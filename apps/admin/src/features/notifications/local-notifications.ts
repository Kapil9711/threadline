import notifee, {
  AndroidImportance,
  AndroidStyle,
  AuthorizationStatus,
  type Notification,
  TriggerType,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import type { Order } from '../../api/types';
import { buildOrderNotificationPlan, type PlannedOrderNotification } from './order-reminders';
import { ORDER_VIBRATION_PATTERN } from './channel';

const NOTIFIED_STORAGE_KEY = 'threadline.notified_order_alerts.v1';
const ORDER_CHANNEL_ID = 'orders';

function isRenderableImageUri(uri?: string): uri is string {
  return Boolean(uri && /^(https?:\/\/|file:\/\/)/i.test(uri));
}

async function ensureOrderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await notifee.createChannel({
    id: ORDER_CHANNEL_ID,
    name: 'Order Due & Overdue Alerts',
    importance: AndroidImportance.HIGH,
    vibration: true,
    vibrationPattern: ORDER_VIBRATION_PATTERN,
    lights: true,
    lightColor: '#49253F',
  });
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  await ensureOrderChannel();

  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return false;
  }

  const settings = await notifee.requestPermission();
  return (
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
  );
}

function buildNotifeeNotification(item: PlannedOrderNotification): Notification {
  const imageUri = isRenderableImageUri(item.thumbnailImage) ? item.thumbnailImage : undefined;

  return {
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    body: item.body,
    data: {
      orderId: item.orderId,
      orderNumber: item.orderNumber,
      kind: item.kind,
    },
    android: {
      channelId: ORDER_CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      pressAction: { id: 'default' },
      ...(imageUri
        ? {
            largeIcon: imageUri,
            style: {
              type: AndroidStyle.BIGPICTURE,
              picture: imageUri,
              title: item.title,
              summary: item.subtitle,
            },
          }
        : {
            style: {
              type: AndroidStyle.BIGTEXT,
              text: item.detailText,
              title: item.title,
              summary: item.subtitle,
            },
          }),
    },
    ios: {
      sound: 'default',
      foregroundPresentationOptions: {
        banner: true,
        list: true,
        sound: true,
        badge: false,
      },
      ...(imageUri ? { attachments: [{ url: imageUri }] } : {}),
    },
  };
}

async function readDeliveredSet(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

async function writeDeliveredSet(ids: Set<string>): Promise<void> {
  try {
    // Keep bounded to the most recent 250 alert IDs
    const trimmed = [...ids].slice(-250);
    await AsyncStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Synchronizes local scheduled and immediate Notifee notifications for orders due tomorrow or overdue.
 */
export async function syncOrderLocalNotifications(orders: readonly Order[]): Promise<void> {
  const permitted = await ensurePermission();
  if (!permitted) return;

  const plan = buildOrderNotificationPlan(orders, new Date());
  const desiredIds = new Set(plan.map((item) => item.id));
  const scheduledIds = new Set(await notifee.getTriggerNotificationIds());

  // Cancel stale order notifications (e.g., orders that were collected/cancelled or rescheduled)
  for (const id of scheduledIds) {
    if (id.startsWith('order:') && !desiredIds.has(id)) {
      await notifee.cancelTriggerNotification(id);
    }
  }

  const delivered = await readDeliveredSet();
  let deliveredChanged = false;

  for (const item of plan) {
    const notification = buildNotifeeNotification(item);
    if (item.fireAt === null) {
      if (delivered.has(item.id)) continue;
      await notifee.displayNotification(notification);
      delivered.add(item.id);
      deliveredChanged = true;
    } else if (!scheduledIds.has(item.id)) {
      await notifee.createTriggerNotification(notification, {
        type: TriggerType.TIMESTAMP,
        timestamp: item.fireAt.getTime(),
      });
    }
  }

  if (deliveredChanged) {
    await writeDeliveredSet(delivered);
  }
}
