import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AppError, http } from '../src/api/http.ts';
import { orderStatuses } from '../src/api/types.ts';
import { buildAndroidOrderStyle, buildRichNotificationContent, parseOrderNotificationData } from '../src/features/notifications/format.ts';
import { sharePermissionRequest } from '../src/features/notifications/permission-request.ts';
import { canRequestNotificationPermission, canSetUpPushNotifications } from '../src/features/notifications/push-platform.ts';
import { registrationDiagnostic, registrationStep } from '../src/features/notifications/registration-diagnostics.ts';
import { ORDER_CHANNEL_ID, ORDER_NOTIFICATION_SOUND, ORDER_VIBRATION_PATTERN } from '../src/features/notifications/channel.ts';

test('Android order notifications use the bundled WAV on a new channel and on Android 7', () => {
  assert.equal(ORDER_CHANNEL_ID, 'orders_custom_tone');
  const source = readFileSync(new URL('../assets/tone/notification.wav', import.meta.url));
  const bundled = readFileSync(new URL(`../android/app/src/main/res/raw/${ORDER_NOTIFICATION_SOUND}.wav`, import.meta.url));
  assert.equal(bundled.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bundled.toString('ascii', 8, 12), 'WAVE');
  assert.deepEqual(bundled, source);

  const push = readFileSync(new URL('../src/features/notifications/push.ts', import.meta.url), 'utf8');
  assert.match(push, /createChannel\(\{\s*id: ORDER_CHANNEL_ID,[^}]*sound: ORDER_NOTIFICATION_SOUND/);
  assert.match(push, /android: \{\s*channelId: ORDER_CHANNEL_ID,[^}]*sound: ORDER_NOTIFICATION_SOUND/);
});

test('customer Expo prebuild config selects dynamic iOS frameworks for Firebase', () => {
  const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.deepEqual(
    config.expo.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties'),
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
  );
});

test('customer Expo prebuild reads the iOS Firebase plist outside the generated ios directory', () => {
  const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.equal(config.expo.ios.googleServicesFile, './GoogleService-Info.plist');
});

test('iOS order notifications play the WAV included in the app target resources', () => {
  const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.ok(config.expo.plugins.includes('./plugins/with-ios-notification-sound'));
  const project = readFileSync(new URL('../ios/SunriseTailors.xcodeproj/project.pbxproj', import.meta.url), 'utf8');
  assert.match(project, /path = "?\.\.\/assets\/tone\/notification\.wav"?;/);
  assert.match(project, /Begin PBXResourcesBuildPhase section[^]*notification\.wav in Resources/);

  const push = readFileSync(new URL('../src/features/notifications/push.ts', import.meta.url), 'utf8');
  assert.match(push, /ios: \{\s*sound: 'notification\.wav'/);
});

test('customer push setup supports Android emulators and physical Android and iOS devices', () => {
  assert.equal(canSetUpPushNotifications('android', false), true);
  assert.equal(canSetUpPushNotifications('android', true), true);
  assert.equal(canSetUpPushNotifications('ios', true), true);
});

test('customer push setup skips iOS simulators, web, and unsupported platforms', () => {
  assert.equal(canSetUpPushNotifications('ios', false), false);
  assert.equal(canSetUpPushNotifications('web', true), false);
  assert.equal(canSetUpPushNotifications('web', false), false);
  assert.equal(canSetUpPushNotifications('', true), false);
});

test('order channel vibration pattern meets Notifee requirements', () => {
  assert.equal(ORDER_VIBRATION_PATTERN.length % 2, 0);
  assert.ok(ORDER_VIBRATION_PATTERN.every((duration) => duration > 0));
});

test('push registration diagnostics identify the failing stage without exposing secrets', async () => {
  const error = { code: 'messaging/unknown', message: 'SERVICE_NOT_AVAILABLE token=secret' };
  assert.equal(registrationDiagnostic('fcm-token', error), 'Push registration failed at fcm-token. code=messaging/unknown reason=SERVICE_NOT_AVAILABLE');
  assert.equal(registrationDiagnostic('api-registration', { code: 'UNAUTHORIZED', status: 401 }), 'Push registration failed at api-registration. code=UNAUTHORIZED status=401');
  assert.doesNotMatch(registrationDiagnostic('api-registration', { code: 'token=secret', message: 'secret' }), /secret/);
  await assert.rejects(registrationStep('fcm-token', () => { throw error; }), /fcm-token.*SERVICE_NOT_AVAILABLE/);
});

test('concurrent permission requests share one prompt and can retry after denial', async () => {
  let calls = 0;
  let finish!: (granted: boolean) => void;
  const request = sharePermissionRequest(() => {
    calls += 1;
    return new Promise<boolean>((resolve) => { finish = resolve; });
  });
  const first = request();
  const second = request();
  await Promise.resolve();
  assert.equal(calls, 1);
  finish(false);
  assert.deepEqual(await Promise.all([first, second]), [false, false]);
  const retry = request();
  await Promise.resolve();
  assert.equal(calls, 2);
  finish(true);
  assert.equal(await retry, true);
});

test('customer app includes all expected order statuses including cancelled', () => {
  assert.deepEqual(orderStatuses, ['received', 'in_progress', 'ready', 'collected', 'cancelled']);
});

test('AppError preserves error code, message, and HTTP status', () => {
  const err = new AppError('CUSTOMER_NOT_VERIFIED', 'Not verified yet', 403);
  assert.equal(err.code, 'CUSTOMER_NOT_VERIFIED');
  assert.equal(err.message, 'Not verified yet');
  assert.equal(err.status, 403);
});

test('Sunrise Tailors app.json, eas.json, and .env.example declare app identity and Sunrise branding', () => {
  const appConfig = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.equal(appConfig.expo.name, 'Sunrise Tailors');
  assert.equal(appConfig.expo.slug, 'sunrise-tailors');
  assert.equal(appConfig.expo.android.adaptiveIcon.backgroundColor, '#5C162E');
  assert.equal(appConfig.expo.version, '1.0.0');
  const easConfig = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  assert.equal(easConfig.build.production.android.buildType, 'app-bundle');
  const envExample = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  assert.match(envExample, /EXPO_PUBLIC_CLIENT_ID=/);
  assert.match(envExample, /EXPO_PUBLIC_API_URL=/);
});

test('Sunrise Tailors branding PNGs exist with expected dimensions', () => {
  const expected: Array<[string, number]> = [
    ['../assets/branding/icon.png', 1024],
    ['../assets/branding/android-foreground.png', 1024],
    ['../assets/branding/splash-mark.png', 512],
    ['../assets/branding/favicon.png', 48],
  ];
  for (const [relativePath, size] of expected) {
    const buf = readFileSync(new URL(relativePath, import.meta.url));
    assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(buf.readUInt32BE(16), size);
    assert.equal(buf.readUInt32BE(20), size);
  }
});

test('customer login avoids duplicate redirect and queries always fetch on mount', () => {
  const loginSource = readFileSync(new URL('../src/app/login.tsx', import.meta.url), 'utf8');
  assert.match(loginSource, /<Redirect href="\/\(customer\)" \/>/);
  assert.doesNotMatch(loginSource, /router\.replace\(/);

  const layoutSource = readFileSync(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(layoutSource, /networkMode:\s*'always'/);

  const queriesSource = readFileSync(new URL('../src/features/orders/queries.ts', import.meta.url), 'utf8');
  assert.match(queriesSource, /refetchOnMount:\s*'always'/);
  assert.equal(http.defaults.timeout, 20000);
});

test('customer login enforces 10-digit mobile number validation', () => {
  const loginSource = readFileSync(new URL('../src/app/login.tsx', import.meta.url), 'utf8');
  assert.match(loginSource, /\/\^\\d\{10\}\$\/\.test\(trimmedPhone\)/);
  assert.match(loginSource, /label="Full Name"/);
  assert.match(loginSource, /setPendingApproval/);

  const pendingSource = readFileSync(new URL('../src/app/pending-approval.tsx', import.meta.url), 'utf8');
  assert.match(pendingSource, /Awaiting Approval/);
  assert.match(pendingSource, /loginCustomer\(/);
});

test('rich notification helpers parse order data and format image + detail content', () => {
  assert.equal(parseOrderNotificationData(undefined), null);
  assert.equal(parseOrderNotificationData({ orderId: 'o1' }), null);

  const parsed = parseOrderNotificationData({
    orderId: 'o1',
    orderNumber: 'TL-000042',
    status: 'ready',
    statusLabel: 'Ready for pickup',
    fulfillmentDate: '2026-12-18',
    paymentStatus: 'paid',
    totalAmount: '150050',
    paymentAmount: '50000',
    title: 'Sunrise Tailors',
    body: 'Your order TL-000042 is ready to be picked up!',
    imageUrl: 'https://api.example.com/api/v1/customer-auth/orders/o1/thumbnail?sig=abc',
  });
  assert.ok(parsed);
  const content = buildRichNotificationContent(parsed);
  assert.equal(content.title, 'Sunrise Tailors');
  assert.equal(content.body, 'Ready for pickup · Amount due: ₹1,000.50');
  assert.equal(content.detailText, content.body);
  assert.equal(content.subtitle, '');
  assert.equal(content.imageUrl, 'https://api.example.com/api/v1/customer-auth/orders/o1/thumbnail?sig=abc');
  const pictureStyle = buildAndroidOrderStyle(content, { picture: 0, text: 1 });
  assert.equal(pictureStyle.type, 0);
  assert.ok('picture' in pictureStyle && pictureStyle.picture === content.imageUrl);
  assert.equal(pictureStyle.summary, content.body);
  const textStyle = buildAndroidOrderStyle({ ...content, imageUrl: undefined }, { picture: 0, text: 1 });
  assert.equal(textStyle.type, 1);
  assert.ok('text' in textStyle && textStyle.text === content.body);
  const missingAmounts = buildRichNotificationContent({ ...parsed, totalAmount: 'null', paymentAmount: undefined });
  assert.equal(missingAmounts.body, 'Ready for pickup');
  assert.equal(buildRichNotificationContent({ ...parsed, totalAmount: '50000', paymentAmount: '50000' }).body, 'Ready for pickup · Amount due: ₹0');
});

test('customer app config enables Firebase Messaging + Notifee for Android and iOS', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.main, 'index.js');
  assert.ok(pkg.dependencies['@notifee/react-native']);
  assert.ok(pkg.dependencies['@react-native-firebase/messaging']);

  const appConfig = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.ok(appConfig.expo.plugins.includes('@react-native-firebase/app'));
  assert.ok(appConfig.expo.plugins.includes('@react-native-firebase/messaging'));
  assert.ok(appConfig.expo.ios.infoPlist.UIBackgroundModes.includes('remote-notification'));
});

test('notification permission is available for local iOS simulator alerts', () => {
  assert.equal(canRequestNotificationPermission('ios'), true);
  assert.equal(canRequestNotificationPermission('android'), true);
  assert.equal(canRequestNotificationPermission('web'), false);
  assert.equal(canRequestNotificationPermission(''), false);
});
