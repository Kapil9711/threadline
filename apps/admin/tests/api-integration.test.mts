import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiBaseUrl, ApiError, authHeaders, createHttpClient } from '../src/api/http.ts';
import { customerKeys, orderKeys, overviewKey } from '../src/api/keys.ts';
import { bindSessionCache } from '../src/api/session-cache.ts';
import { createSubmissionKeys } from '../src/api/submission.ts';
import { paymentStatuses, type OrderUpdateInput, type Session } from '../src/api/types.ts';
import { createAuthStore } from '../src/features/auth/store.ts';
import { createCustomerFilters } from '../src/features/customers/store.ts';
import { validateCustomer } from '../src/features/customers/validation.ts';
import { createOrderFilters } from '../src/features/orders/store.ts';
import { isCalendarDate } from '../src/features/orders/validation.ts';
import { createPreferencesStore } from '../src/features/preferences/store.ts';

const session = (token: string): Session => ({
  token, tokenType: 'Bearer', expiresAt: '2026-12-15T00:00:00.000Z',
  account: { id: 'test-account', email: 'test@example.test', role: 'admin', customerId: null },
});

test('Axios uses a single versioned API base URL with explicit session headers', async () => {
  const origin = 'http://10.0.2.2:4000';
  assert.equal(apiBaseUrl(undefined, origin), origin + '/api/v1');
  assert.equal(apiBaseUrl(' https://api.example.test/api/v1/ ', origin), 'https://api.example.test/api/v1');
  const client = createHttpClient(apiBaseUrl(undefined, origin), () => assert.fail('No unauthorized callback expected'));
  assert.equal(client.defaults.timeout, 20000);
  const controller = new AbortController();
  client.defaults.adapter = async (config) => {
    assert.equal(client.getUri(config), origin + '/api/v1/customers?page=2');
    assert.equal(config.headers.get('Authorization'), 'Bearer active');
    assert.equal(config.signal, controller.signal);
    return { data: { items: [] }, status: 200, statusText: 'OK', headers: {}, config };
  };
  const response = await client.get('/customers', {
    headers: authHeaders('active'), params: { page: 2 }, signal: controller.signal,
  });
  assert.deepEqual(response.data, { items: [] });
  assert.equal(client.defaults.headers.common.Authorization, undefined);
});

test('HTTP errors preserve validation fields without returning raw credentials or request config', async () => {
  const client = createHttpClient('https://api.example.test/api/v1', () => assert.fail('Unexpected unauthorized callback'));
  client.defaults.adapter = async (config) => {
    throw new AxiosError('bad request', 'ERR_BAD_REQUEST', config, undefined, {
      config, status: 400, statusText: 'Bad Request', headers: {},
      data: { error: { code: 'VALIDATION_ERROR', fields: [{ field: 'name', message: 'Required' }, false] } },
    });
  };
  await assert.rejects(client.post('/customers', { name: '' }), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.deepEqual(error.fields, [{ field: 'name', message: 'Required' }]);
    assert.equal('config' in error, false);
    return true;
  });
});

test('a late 401 from another session cannot sign out the current session', async () => {
  const store = createAuthStore();
  const client = createHttpClient('https://api.example.test/api/v1', (token) => store.getState().endSession(token, true));
  store.getState().beginSession(session('current'));
  client.defaults.adapter = async (config) => {
    throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
      config, status: 401, statusText: 'Unauthorized', headers: {}, data: { error: { code: 'UNAUTHENTICATED' } },
    });
  };
  await assert.rejects(client.get('/orders', { headers: authHeaders('old') }), { code: 'UNAUTHENTICATED' });
  assert.equal(store.getState().session?.token, 'current');
  await assert.rejects(client.post('/auth/login', { email: 'test@example.test', password: 'bad' }), { code: 'UNAUTHENTICATED' });
  assert.equal(store.getState().session?.token, 'current');
  await assert.rejects(client.get('/orders', { headers: authHeaders('current') }), { status: 401 });
  assert.equal(store.getState().session, null);
  assert.equal(store.getState().expired, true);
});

test('session changes cancel work and remove old TanStack rows while keeping other cache keys separate', async () => {
  const store = createAuthStore();
  const client = new QueryClient();
  let reset = 0;
  const unsubscribe = bindSessionCache(client, store, () => { reset++; });
  try {
    store.getState().beginSession(session('first'));
    const first = store.getState().revision;
    client.setQueryData(customerKeys.list(first, { page: 1, pageSize: 20 }), { items: ['private'] });
    client.setQueryData(['other'], 'keep');
    client.getMutationCache().build(client, { mutationKey: customerKeys.all(first) });
    let aborted = false;
    const inflight = client.fetchQuery({
      queryKey: overviewKey(first),
      queryFn: ({ signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => { aborted = true; reject(new Error('aborted')); }, { once: true });
      }),
    });
    const cancelled = assert.rejects(inflight);
    store.getState().endSession('first');
    await cancelled;
    assert.equal(aborted, true);
    assert.equal(client.getQueryData(customerKeys.list(first, { page: 1, pageSize: 20 })), undefined);
    assert.equal(client.getQueryData(['other']), 'keep');
    assert.equal(client.getMutationCache().getAll().length, 0);
    assert.equal(reset, 2);
    assert.notDeepEqual(orderKeys.list(first, { page: 1, pageSize: 20 }), orderKeys.list(store.getState().revision, { page: 1, pageSize: 20 }));
  } finally {
    unsubscribe();
    client.clear();
  }
});

test('customer and order filters are independent and reset pagination when searching or changing status', () => {
  const customers = createCustomerFilters();
  const orders = createOrderFilters();
  customers.getState().turnPage(4);
  orders.getState().turnPage(3);
  customers.getState().search('  Meera  ');
  assert.equal(customers.getState().page, 1);
  assert.equal(customers.getState().query, 'Meera');
  assert.equal(orders.getState().page, 3);
  orders.getState().filter('ready');
  assert.equal(orders.getState().status, 'ready');
  assert.equal(orders.getState().page, 1);
  assert.equal(customers.getState().query, 'Meera');
});

test('create retries retain the key for unchanged input and start a new key for changed input', () => {
  let next = 0;
  const keys = createSubmissionKeys(() => 'test-key-' + ++next);
  assert.equal(keys.forPayload({ name: 'Meera' }), 'test-key-1');
  assert.equal(keys.forPayload({ name: 'Meera' }), 'test-key-1');
  assert.equal(keys.forPayload({ name: 'Anita' }), 'test-key-2');
  keys.reset();
  assert.equal(keys.forPayload({ name: 'Anita' }), 'test-key-3');
});

test('forms reject malformed calendar dates and normalize customer contact fields', () => {
  assert.equal(isCalendarDate('2028-02-29'), true);
  assert.equal(isCalendarDate('2026-02-29'), false);
  assert.equal(isCalendarDate('2026-13-01'), false);
  const draft = validateCustomer({ name: '  मीरा  ', phone: ' 0000000000 ', address: ' Jaipur\nRajasthan ' });
  assert.deepEqual(draft, {
    value: { name: 'मीरा', phone: '0000000000', address: 'Jaipur\nRajasthan' },
    errors: { name: false, phone: false },
  });
  assert.deepEqual(validateCustomer({ name: 'Example', phone: '9876543210' }), {
    value: { name: 'Example', phone: '9876543210', address: '' },
    errors: { name: false, phone: false },
  });
  for (const invalid of ['123', '+91 98765 43210', '98765432101', '98765abcde']) {
    assert.equal(validateCustomer({ name: 'Example', phone: invalid, address: 'Jaipur' }).errors.phone, true);
  }
});

test('the preferences store restores and persists language and onboarding independently of authentication', async () => {
  const writes: string[] = [];
  const store = createPreferencesStore({
    async getItem() { return '{"language":"hi","welcomeComplete":false}'; },
    async setItem(_key, value) { writes.push(value); },
  }, 'en-IN');
  await store.getState().hydrate();
  assert.equal(store.getState().ready, true);
  assert.equal(store.getState().language, 'hi');
  store.getState().finishWelcome();
  store.getState().setLanguage('en');
  store.getState().setThemeMode('dark');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(writes.map((value) => JSON.parse(value)), [
    { language: 'hi', welcomeComplete: true, themeMode: 'light' },
    { language: 'en', welcomeComplete: true, themeMode: 'light' },
    { language: 'en', welcomeComplete: true, themeMode: 'dark' },
  ]);
});

test('order payment PATCH sends the total and received amount as separate fields with auth headers', async () => {
  assert.deepEqual(paymentStatuses, ['unpaid', 'partial', 'paid']);
  const client = createHttpClient('https://api.example.test/api/v1', () => assert.fail('Unexpected unauthorized callback'));
  const payload: OrderUpdateInput = { totalAmount: 125000, paymentAmount: 35000, paymentStatus: 'partial', paymentMode: 'UPI' };
  client.defaults.adapter = async (config) => {
    assert.equal(config.method, 'patch');
    assert.equal(client.getUri(config), 'https://api.example.test/api/v1/orders/order-1');
    assert.equal(config.headers.get('Authorization'), 'Bearer admin-token');
    assert.deepEqual(JSON.parse(String(config.data)), payload);
    return {
      data: { id: 'order-1', ...payload },
      status: 200, statusText: 'OK', headers: {}, config,
    };
  };
  const { data } = await client.patch<OrderUpdateInput>(
    '/orders/order-1',
    payload,
    { headers: authHeaders('admin-token') },
  );
  assert.equal(data.paymentStatus, 'partial');
  assert.equal(data.paymentMode, 'UPI');
  assert.equal(data.totalAmount, 125000);
  assert.equal(data.paymentAmount, 35000);
});
