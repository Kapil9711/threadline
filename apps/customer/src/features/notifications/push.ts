import notifee, { AndroidImportance, AndroidStyle, AuthorizationStatus } from '@notifee/react-native';
import {
  AuthorizationStatus as FcmAuthorizationStatus,
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
  requestPermission as requestFcmPermission,
} from '@react-native-firebase/messaging';
import * as Device from 'expo-device';
import { PermissionsAndroid, Platform } from 'react-native';
import { registerPushToken } from '../../api/customerApi';
import { buildRichNotificationContent, parseOrderNotificationData } from './format';

export const ORDER_CHANNEL_ID = 'orders';

export type IncomingRemoteMessage = Parameters<Parameters<typeof onMessage>[1]>[0];

/**
 * Ensures the Android high-importance notification channel exists before displaying or registering.
 */
export async function ensureOrderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await notifee.createChannel({
    id: ORDER_CHANNEL_ID,
    name: 'Order Updates',
    importance: AndroidImportance.HIGH,
    vibration: true,
    vibrationPattern: [0, 250, 250, 250],
    lights: true,
    lightColor: '#D9480F',
  });
}

/**
 * Renders a rich notification (with order image on Android BigPicture / iOS attachment when available)
 * from an incoming FCM data message.
 */
export async function displayOrderNotification(remoteMessage: IncomingRemoteMessage): Promise<void> {
  if (Platform.OS === 'web') return;
  const payload = parseOrderNotificationData(remoteMessage.data as Record<string, unknown> | undefined);
  if (!payload) return;

  await ensureOrderChannel();
  const content = buildRichNotificationContent(payload);

  await notifee.displayNotification({
    id: `order-${content.orderId}`,
    title: content.title,
    subtitle: content.subtitle,
    body: content.body,
    data: {
      orderId: content.orderId,
      orderNumber: content.orderNumber,
    },
    android: {
      channelId: ORDER_CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      pressAction: { id: 'default' },
      ...(content.imageUrl
        ? {
            largeIcon: content.imageUrl,
            style: {
              type: AndroidStyle.BIGPICTURE,
              picture: content.imageUrl,
              title: content.title,
              summary: content.subtitle,
            },
          }
        : {
            style: {
              type: AndroidStyle.BIGTEXT,
              text: content.detailText,
              title: content.title,
              summary: content.subtitle,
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
      ...(content.imageUrl ? { attachments: [{ url: content.imageUrl }] } : {}),
    },
  });
}

async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return false;
  }

  const settings = await notifee.requestPermission();
  const allowed =
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
  if (!allowed) return false;

  if (Platform.OS === 'ios') {
    const authStatus = await requestFcmPermission(getMessaging());
    return (
      authStatus === FcmAuthorizationStatus.AUTHORIZED ||
      authStatus === FcmAuthorizationStatus.PROVISIONAL
    );
  }
  return true;
}

/**
 * Requests notification permission, obtains the device's FCM token, registers it with the backend,
 * and subscribes to token refreshes. Returns an unsubscribe callback.
 */
export async function syncCustomerPushToken(authToken: string): Promise<() => void> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return () => undefined;
  }

  await ensureOrderChannel();
  const permitted = await requestNotificationPermission();
  if (!permitted) {
    return () => undefined;
  }

  const messagingInstance = getMessaging();
  if (Platform.OS === 'ios' && !messagingInstance.isDeviceRegisteredForRemoteMessages) {
    await registerDeviceForRemoteMessages(messagingInstance);
  }

  const fcmToken = await getToken(messagingInstance);
  if (fcmToken) {
    await registerPushToken(authToken, fcmToken);
  }

  return onTokenRefresh(messagingInstance, (nextToken: string) => {
    if (nextToken) {
      void registerPushToken(authToken, nextToken).catch(() => {
        // Best-effort refresh registration
      });
    }
  });
}
