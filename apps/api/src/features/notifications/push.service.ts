import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { shopDay } from '../../calendar.js';
import type { Stores } from '../../database/stores.js';
import type { Order, OrderStatus } from '../orders/orders.schema.js';

export type ExpoPushMessage = {
  to: string;
  sound?: 'default';
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

export type PushSender = (messages: ExpoPushMessage[]) => Promise<void>;

export type PushMediaOptions = {
  publicApiUrl?: string;
  pushMediaSecret?: string;
};

const statusDisplay: Record<OrderStatus, string> = {
  received: 'Received',
  in_progress: 'In progress',
  ready: 'Ready for pickup',
  collected: 'Collected',
  cancelled: 'Cancelled',
};

function isExpoToken(token: string): boolean {
  return token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[');
}

/**
 * Computes an HMAC-SHA256 signature for an order's thumbnail URL.
 */
export function signOrderThumbnail(orderId: string, updatedAt: string, secret: string): string {
  return createHmac('sha256', secret).update(`${orderId}:${updatedAt}`).digest('hex');
}

/**
 * Verifies an order thumbnail signature in constant time.
 */
export function verifyOrderThumbnailSignature(
  orderId: string,
  updatedAt: string,
  signature: string,
  secret: string,
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signOrderThumbnail(orderId, updatedAt, secret);
  const actualBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

function buildOrderImageUrl(order: Order, media?: PushMediaOptions): string | undefined {
  if (!order.thumbnailImage) return undefined;
  if (/^https?:\/\//i.test(order.thumbnailImage)) return order.thumbnailImage;
  if (!order.thumbnailImage.startsWith('data:image/') || !media?.publicApiUrl || !media.pushMediaSecret) {
    return undefined;
  }
  const sig = signOrderThumbnail(order.id, order.updatedAt, media.pushMediaSecret);
  return `${media.publicApiUrl}/api/v1/customer-auth/orders/${order.id}/thumbnail?sig=${sig}`;
}

function toFcmData(message: ExpoPushMessage): Record<string, string> {
  const result: Record<string, string> = {
    title: message.title,
    body: message.body,
  };
  if (message.data) {
    for (const [key, value] of Object.entries(message.data)) {
      if (value !== undefined && value !== null && String(value) !== '') {
        result[key] = String(value);
      }
    }
  }
  return result;
}

export async function defaultExpoPushSender(messages: ExpoPushMessage[]) {
  if (!messages.length) return;
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messages),
  });
}

let cachedMessaging: Messaging | null = null;
let warnedMissingFirebase = false;

function resolveFirebaseMessaging(serviceAccountJson?: string, serviceAccountPath?: string): Messaging | null {
  if (cachedMessaging) return cachedMessaging;
  const rawJson = serviceAccountJson || (serviceAccountPath ? readFileSync(serviceAccountPath, 'utf8') : undefined);
  if (!rawJson) return null;
  const existing = getApps()[0];
  if (existing) {
    cachedMessaging = getMessaging(existing);
    return cachedMessaging;
  }
  const parsed = JSON.parse(rawJson) as ServiceAccount;
  const app = initializeApp({ credential: cert(parsed) });
  cachedMessaging = getMessaging(app);
  return cachedMessaging;
}

/**
 * Creates a PushSender that dispatches Expo tokens via Expo Push API and native FCM tokens
 * as high-priority data-only FCM messages for Notifee rich rendering on Android & iOS.
 */
export function createCombinedPushSender(
  serviceAccountJson?: string,
  logError: (error: unknown) => void = () => undefined,
  serviceAccountPath?: string,
): PushSender {
  return async (messages: ExpoPushMessage[]) => {
    const expoMessages = messages.filter((msg) => isExpoToken(msg.to));
    const fcmMessages = messages.filter((msg) => !isExpoToken(msg.to));

    if (expoMessages.length > 0) {
      await defaultExpoPushSender(expoMessages);
    }

    if (fcmMessages.length > 0) {
      const messaging = resolveFirebaseMessaging(serviceAccountJson, serviceAccountPath);
      if (!messaging) {
        if (!warnedMissingFirebase) {
          warnedMissingFirebase = true;
          console.warn(
            'FCM push skipped: set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH in apps/api/.env to send native push notifications.',
          );
        }
        return;
      }
      await Promise.all(
        fcmMessages.map((msg) =>
          messaging.send({
            token: msg.to,
            data: toFcmData(msg),
            android: {
              priority: 'high',
            },
            apns: {
              headers: {
                'apns-priority': '10',
              },
              payload: {
                aps: {
                  'content-available': 1,
                  'mutable-content': 1,
                },
              },
            },
          }).catch((error) => {
            logError(error);
          }),
        ),
      );
    }
  };
}

/**
 * Dispatches push notifications on order status changes and daily reminders for ready orders.
 */
export class PushNotificationService {
  constructor(
    private readonly customers: Pick<Stores['customers'], 'getPushToken'>,
    private readonly orders: Pick<Stores['orders'], 'findReadyForReminder' | 'markReadyReminderSent'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
    private readonly sender: PushSender = defaultExpoPushSender,
    private readonly logError: (error: unknown) => void = () => undefined,
    private readonly media?: PushMediaOptions,
  ) {}

  private buildOrderData(order: Order): Record<string, unknown> {
    const imageUrl = buildOrderImageUrl(order, this.media);
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      statusLabel: statusDisplay[order.status],
      fulfillmentDate: order.fulfillmentDate,
      paymentStatus: order.paymentStatus,
      ...(order.totalAmount != null ? { totalAmount: String(order.totalAmount) } : {}),
      ...(order.paymentAmount != null ? { paymentAmount: String(order.paymentAmount) } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    };
  }

  async notifyOrderStatusChanged(order: Order) {
    try {
      const token = await this.customers.getPushToken(order.customerId, order.clientId);
      if (!token) return;
      const body = order.status === 'ready'
        ? `Your order ${order.orderNumber} is ready to be picked up!`
        : `Your order ${order.orderNumber} status is now ${statusDisplay[order.status]}.`;
      await this.sender([{
        to: token,
        sound: 'default',
        title: 'Sunrise Tailors',
        body,
        data: this.buildOrderData(order),
      }]);
      if (order.status === 'ready') {
        await this.orders.markReadyReminderSent(order.id, shopDay(this.clock(), this.timezone));
      }
    } catch (error) {
      this.logError(error);
    }
  }

  async sendDailyReadyReminders() {
    const today = shopDay(this.clock(), this.timezone);
    const readyOrders = await this.orders.findReadyForReminder(today);
    let sent = 0;
    for (const order of readyOrders) {
      try {
        const token = await this.customers.getPushToken(order.customerId, order.clientId);
        if (token) {
          await this.sender([{
            to: token,
            sound: 'default',
            title: 'Sunrise Tailors',
            body: `Reminder: Your order ${order.orderNumber} is ready to be picked up.`,
            data: this.buildOrderData(order),
          }]);
          sent += 1;
        }
        await this.orders.markReadyReminderSent(order.id, today);
      } catch (error) {
        this.logError(error);
      }
    }
    return sent;
  }
}
