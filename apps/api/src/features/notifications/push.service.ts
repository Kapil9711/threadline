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

const statusDisplay: Record<OrderStatus, string> = {
  received: 'Received',
  in_progress: 'In progress',
  ready: 'Ready for pickup',
  collected: 'Collected',
  cancelled: 'Cancelled',
};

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

/**
 * Dispatches Expo push notifications on order status changes and daily reminders for ready orders.
 */
export class PushNotificationService {
  constructor(
    private readonly customers: Pick<Stores['customers'], 'getPushToken'>,
    private readonly orders: Pick<Stores['orders'], 'findReadyForReminder' | 'markReadyReminderSent'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
    private readonly sender: PushSender = defaultExpoPushSender,
    private readonly logError: (error: unknown) => void = () => undefined,
  ) {}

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
        data: { orderId: order.id, orderNumber: order.orderNumber, status: order.status },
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
            data: { orderId: order.id, orderNumber: order.orderNumber, status: 'ready' },
          }]);
          sent++;
        }
        await this.orders.markReadyReminderSent(order.id, today);
      } catch (error) {
        this.logError(error);
      }
    }
    return sent;
  }
}
