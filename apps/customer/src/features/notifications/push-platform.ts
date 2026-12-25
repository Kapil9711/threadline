/** Defines which customer app runtimes can attempt native push registration. */

/**
 * Returns whether the given platform and physical-device status allow push setup.
 * Android emulators with Google Play services can obtain FCM tokens.
 */
export function canSetUpPushNotifications(platform: string, isPhysicalDevice: boolean): boolean {
  return platform === 'android' || (platform === 'ios' && isPhysicalDevice);
}

/** Returns whether the platform can display notifications and request permission. */
export function canRequestNotificationPermission(platform: string): boolean {
  return platform === 'android' || platform === 'ios';
}
