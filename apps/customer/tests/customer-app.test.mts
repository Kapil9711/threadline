import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AppError, http } from '../src/api/http.ts';
import { orderStatuses } from '../src/api/types.ts';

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
