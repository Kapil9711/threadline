import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Order } from '../../api/types';
import { buildOrderNotificationPlan } from './order-reminders';

const NOTIFIED_STORAGE_KEY = 'threadline.notified_order_alerts.v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Order Due & Overdue Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#49253F',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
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
 * Synchronizes local scheduled and immediate notifications for orders due tomorrow or overdue.
 */
export async function syncOrderLocalNotifications(orders: readonly Order[]): Promise<void> {
  const permitted = await ensurePermission();
  if (!permitted) return;

  const plan = buildOrderNotificationPlan(orders, new Date());
  const desiredIds = new Set(plan.map((item) => item.id));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledIds = new Set(scheduled.map((item) => item.identifier));

  // Cancel stale order notifications (e.g., orders that were collected/cancelled or rescheduled)
  for (const item of scheduled) {
    if (item.identifier.startsWith('order:') && !desiredIds.has(item.identifier)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    }
  }

  const delivered = await readDeliveredSet();
  let deliveredChanged = false;

  for (const item of plan) {
    if (item.fireAt === null) {
      if (delivered.has(item.id)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {
          title: item.title,
          body: item.body,
          sound: 'default',
          data: { orderId: item.orderId, kind: item.kind },
        },
        trigger: null,
      });
      delivered.add(item.id);
      deliveredChanged = true;
    } else if (!scheduledIds.has(item.id)) {
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {
          title: item.title,
          body: item.body,
          sound: 'default',
          data: { orderId: item.orderId, kind: item.kind },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.fireAt,
          channelId: Platform.OS === 'android' ? 'orders' : undefined,
        },
      });
    }
  }

  if (deliveredChanged) {
    await writeDeliveredSet(delivered);
  }
}
