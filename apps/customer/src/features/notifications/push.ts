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
import { buildAndroidOrderStyle, buildRichNotificationContent, parseOrderNotificationData } from './format';
import { sharePermissionRequest } from './permission-request';
import { canRequestNotificationPermission, canSetUpPushNotifications } from './push-platform';
import { registrationStep } from './registration-diagnostics';
import { ORDER_CHANNEL_ID, ORDER_NOTIFICATION_SOUND, ORDER_VIBRATION_PATTERN } from './channel';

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
    sound: ORDER_NOTIFICATION_SOUND,
    vibration: true,
    vibrationPattern: ORDER_VIBRATION_PATTERN,
    lights: true,
    lightColor: '#D9480F',
  });
}

/**
 * Renders order details and an optional expanded Android image or iOS attachment.
 * from an incoming FCM data message.
 */
export async function displayOrderNotification(remoteMessage: IncomingRemoteMessage): Promise<void> {
  if (Platform.OS === 'web') return;
  const payload = parseOrderNotificationData(remoteMessage.data as Record<string, unknown> | undefined);
  if (!payload) return;

  await ensureOrderChannel();
  const content = buildRichNotificationContent(payload);

  const notification = {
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
      sound: ORDER_NOTIFICATION_SOUND,
      pressAction: { id: 'default' },
      ...(content.imageUrl ? { largeIcon: content.imageUrl } : {}),
      style: buildAndroidOrderStyle(content, { picture: AndroidStyle.BIGPICTURE, text: AndroidStyle.BIGTEXT }),
    },
    ios: {
      sound: 'notification.wav',
      foregroundPresentationOptions: {
        banner: true,
        list: true,
        sound: true,
        badge: false,
      },
      ...(content.imageUrl ? { attachments: [{ url: content.imageUrl }] } : {}),
    },
  };
  try {
    await notifee.displayNotification(notification);
  } catch (error) {
    if (!content.imageUrl) throw error;
    // Keep the order update visible if the image cannot be downloaded.
    await notifee.displayNotification({
      ...notification,
      android: {
        ...notification.android,
        largeIcon: undefined,
        style: buildAndroidOrderStyle({ ...content, imageUrl: undefined }, { picture: AndroidStyle.BIGPICTURE, text: AndroidStyle.BIGTEXT }),
      },
      ios: { ...notification.ios, attachments: undefined },
    });
  }
}

async function askNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return false;
  }

  const settings = await notifee.requestPermission();
  const allowed =
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
  if (!allowed) return false;

  if (Platform.OS === 'ios' && Device.isDevice) {
    const authStatus = await requestFcmPermission(getMessaging());
    return (
      authStatus === FcmAuthorizationStatus.AUTHORIZED ||
      authStatus === FcmAuthorizationStatus.PROVISIONAL
    );
  }
  return true;
}

/** Request permission on launch and share an in-flight request with token registration. */
export const requestNotificationPermission = sharePermissionRequest((): Promise<boolean> => {
  if (!canRequestNotificationPermission(Platform.OS)) return Promise.resolve(false);
  return askNotificationPermission();
});

/**
 * Requests notification permission, obtains the device's FCM token, registers it with the backend,
 * and subscribes to token refreshes. Returns an unsubscribe callback.
 */
export async function syncCustomerPushToken(authToken: string): Promise<() => void> {
  if (!canSetUpPushNotifications(Platform.OS, Device.isDevice)) {
    return () => undefined;
  }

  await registrationStep('channel', ensureOrderChannel);
  const permitted = await registrationStep('permission', requestNotificationPermission);
  if (!permitted) {
    return () => undefined;
  }

  const messagingInstance = await registrationStep('firebase-init', () => getMessaging());
  if (Platform.OS === 'ios' && !messagingInstance.isDeviceRegisteredForRemoteMessages) {
    await registrationStep('device-registration', () => registerDeviceForRemoteMessages(messagingInstance));
  }

  const fcmToken = await registrationStep('fcm-token', () => getToken(messagingInstance));
  if (fcmToken) {
    await registrationStep('api-registration', () => registerPushToken(authToken, fcmToken));
  }

  return onTokenRefresh(messagingInstance, (nextToken: string) => {
    if (nextToken) {
      void registerPushToken(authToken, nextToken).catch(() => {
        // Best-effort refresh registration
      });
    }
  });
}
