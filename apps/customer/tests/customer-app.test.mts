import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AppError } from '../src/api/http.ts';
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

test('Sunrise Tailors app.json and .env.example declare app identity and EXPO_PUBLIC_CLIENT_ID', () => {
  const appConfig = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.equal(appConfig.expo.name, 'Sunrise Tailors');
  assert.equal(appConfig.expo.slug, 'sunrise-tailors');
  const envExample = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  assert.match(envExample, /EXPO_PUBLIC_CLIENT_ID=/);
  assert.match(envExample, /EXPO_PUBLIC_API_URL=/);
});
