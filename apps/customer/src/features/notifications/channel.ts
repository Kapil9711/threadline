/** Notifee requires an even number of strictly positive vibration durations. */
export const ORDER_VIBRATION_PATTERN = [1, 250, 250, 250];

/** Android keeps channel sound settings after creation, so the audible channel needs a new ID. */
export const ORDER_CHANNEL_ID = 'orders_custom_tone';

/** The Android raw resource basename for the bundled order notification tone. */
export const ORDER_NOTIFICATION_SOUND = 'order_notification';
