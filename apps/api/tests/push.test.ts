import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFcmMessage, createCombinedPushSender } from '../src/features/notifications/push.service.js';

const orderPush = {
  to: 'test-fcm-token',
  title: 'Sunrise Tailors',
  body: 'Your order is ready.',
  data: { orderId: 'order-1', totalAmount: 0, absent: null },
};

test('FCM sends a priority-5 background push on iOS and high-priority data on Android', () => {
  assert.deepEqual(buildFcmMessage(orderPush), {
    token: orderPush.to,
    data: { title: orderPush.title, body: orderPush.body, orderId: 'order-1', totalAmount: '0' },
    android: { priority: 'high' },
    apns: {
      headers: { 'apns-push-type': 'background', 'apns-priority': '5' },
      payload: { aps: { contentAvailable: true } },
    },
  });
});

test('FCM dispatch skips empty batches and rejects native pushes without credentials', async () => {
  const send = createCombinedPushSender();
  await send([]);
  await assert.rejects(send([orderPush]), /FCM requires FIREBASE_SERVICE_ACCOUNT/);
});
