import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createApp } from '../src/app.js';
import { configFrom } from '../src/env.js';

test('Vercel can supply the complete Firebase service account as JSON', () => {
  const account = { project_id: 'test-project', client_email: 'test@example.invalid', private_key: 'line 1\nline 2' };
  const json = JSON.stringify(account);
  const config = configFrom({ FIREBASE_SERVICE_ACCOUNT_JSON: json });
  assert.deepEqual(JSON.parse(config.firebaseServiceAccountJson!), account);
  assert.equal(config.firebaseServiceAccountPath, undefined);
});
import { createTestStores } from './test-stores.js';
import { AuthService } from '../src/features/auth/auth.service.js';
import { PushNotificationService, signOrderThumbnail, type ExpoPushMessage } from '../src/features/notifications/push.service.js';
import { schemaValidator, type Schema } from '../src/http/validation.js';
import { request } from './http-fixture.js';

const api = '/api/v1';
const password = 'test-fixture-password';
const customerInput = { name: '  मीरा Sharma  ', phone: '+91 98765-43210', address: ' Jaipur\nRajasthan ' };
const fixedDate = new Date('2026-12-13T20:00:00.000Z');

function fixture(_t: TestContext, options: { adminBootstrapKey?: string; publicApiUrl?: string; pushMediaSecret?: string } = {}) {
  const { stores, sessions, customers } = createTestStores();
  let time = fixedDate.getTime();
  const clock = () => new Date(time);
  const config = { timezone: 'Asia/Kolkata', enableDocs: true, webOrigins: ['http://localhost:8081'], ...options };
  const logs: unknown[] = [];
  const pushMessages: ExpoPushMessage[] = [];
  const pushSender = async (messages: readonly ExpoPushMessage[]) => { pushMessages.push(...messages); };
  const service = new AuthService(stores.auth, clock);
  return {
    app: createApp({ stores, config, clock, logError: (error) => logs.push(error), pushSender }),
    service, stores, sessions, customers, config, logs, pushMessages, pushSender, clock,
    advance: (milliseconds: number) => { time += milliseconds; },
  };
}

type App = ReturnType<typeof createApp>;
const post = (app: App, path: string, body: unknown, token?: string, headers?: Record<string, string>) =>
  request(app, api + path, { method: 'POST', body, token, headers });

async function adminSession(setup: ReturnType<typeof fixture>) {
  const { service, app } = setup;
  await service.provision('owner@example.test', password, 'admin', null);
  const response = await post(app, '/auth/login', { email: 'OWNER@example.test', password, role: 'admin' });
  assert.equal(response.status, 200, response.body);
  return response.json().token as string;
}

test('sign-in derives the role, exposes no password hash, and rejects revoked or expired sessions', async (t) => {
  const setup = fixture(t);
  const { app, sessions } = setup;
  const token = await adminSession(setup);
  const [stored] = sessions.keys();
  assert.match(stored, /^[a-f0-9]{64}$/);
  assert.notEqual(stored, token);
  const me = await request(app, api + '/auth/me', { token });
  assert.equal(me.status, 200);
  assert.deepEqual(Object.keys(me.json()).sort(), ['customerId', 'email', 'id', 'permissions', 'rbacRoleId', 'rbacRoleName', 'role']);
  assert.equal(me.json().role, 'admin');
  assert.equal(me.headers['cache-control'], 'no-store');
  const invalidRole = await post(app, '/auth/login', { email: 'owner@example.test', password, role: 'client' });
  assert.equal(invalidRole.status, 401);
  assert.equal(invalidRole.json().error.code, 'INVALID_CREDENTIALS');
  const badPassword = await post(app, '/auth/login', { email: 'owner@example.test', password: 'wrong-password' });
  assert.equal(badPassword.json().error.code, 'INVALID_CREDENTIALS');
  assert.equal((await request(app, api + '/auth/logout', { token, method: 'POST' })).status, 204);
  assert.equal((await request(app, api + '/auth/me', { token })).status, 401);
  const second = (await post(app, '/auth/login', { email: 'owner@example.test', password })).json().token;
  setup.advance(30 * 24 * 60 * 60 * 1000);
  assert.equal((await request(app, api + '/auth/me', { token: second })).status, 401);
});

test('customers support localized input, stable pagination, literal search, and retry keys', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const token = await adminSession(setup);
  const unselected = await request(app, api + '/customers', { token, headers: { 'X-Act-As-Client': '' } });
  assert.equal(unselected.status, 400);
  assert.equal(unselected.json().error.code, 'CLIENT_REQUIRED');
  const before = await request(app, api + '/customers', { token });
  assert.deepEqual(before.json(), { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
  const headers = { 'Idempotency-Key': 'customer-create-01' };
  const created = await post(app, '/customers', customerInput, token, headers);
  assert.equal(created.status, 201, created.body);
  assert.equal(created.json().name, 'मीरा Sharma');
  assert.equal(created.json().address, 'Jaipur\nRajasthan');
  assert.equal(created.headers.location, api + '/customers/' + created.json().id);
  const replay = await post(app, '/customers', customerInput, token, headers);
  assert.equal(replay.json().id, created.json().id);
  const conflict = await post(app, '/customers', { ...customerInput, name: 'Another Name' }, token, headers);
  assert.equal(conflict.status, 409);
  assert.equal(conflict.json().error.code, 'IDEMPOTENCY_CONFLICT');
  assert.equal((await post(app, '/customers', { ...customerInput, name: 'Asha', phone: '+91 98765-43211' }, token)).status, 201);
  const page = await request(app, api + '/customers?page=2&pageSize=1', { token });
  assert.equal(page.json().items[0].id, created.json().id);
  assert.deepEqual(page.json().pagination, { page: 2, pageSize: 1, totalItems: 2, totalPages: 2 });
  const beyond = await request(app, api + '/customers?page=3&pageSize=1', { token });
  assert.equal(beyond.json().pagination.totalItems, 2);
  assert.deepEqual(beyond.json().items, []);
  const search = await request(app, api + '/customers?q=' + encodeURIComponent('+91 98765'), { token });
  assert.equal(search.json().items.length, 2);
  const nameSearch = await request(app, api + '/customers?q=' + encodeURIComponent('मीरा'), { token });
  assert.equal(nameSearch.json().items.length, 1);
  const noWildcards = await request(app, api + '/customers?q=%25', { token });
  assert.equal(noWildcards.json().items.length, 0);
  assert.equal((await request(app, created.headers.location, { token })).status, 200);
  assert.equal((await request(app, api + '/customers/' + randomUUID(), { token })).status, 404);
  const edited = await request(app, api + '/customers/' + created.json().id, {
    method: 'PATCH', body: { name: 'Meera Updated', phone: '+91 98765-43210', address: '' }, token,
  });
  assert.equal(edited.status, 200, edited.body);
  assert.equal(edited.json().name, 'Meera Updated');
  const duplicateOnEdit = await request(app, api + '/customers/' + created.json().id, {
    method: 'PATCH', body: { name: 'Meera Updated', phone: '+91 98765-43211' }, token,
  });
  assert.equal(duplicateOnEdit.status, 409);
  const deleted = await request(app, api + '/customers/' + created.json().id, { method: 'DELETE', token });
  assert.equal(deleted.status, 204);
  assert.equal((await request(app, api + '/customers/' + created.json().id, { token })).status, 404);
});

test('admin shop records require a selected client and stay isolated by client', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);
  const role = await post(app, '/roles', {
    name: 'Second shop', permissions: ['overview', 'customers', 'orders'].map((featureKey) => ({
      featureKey, read: true, create: true, edit: true, delete: true,
    })),
  }, admin);
  assert.equal(role.status, 201, role.body);
  const createdClient = await post(app, '/clients', {
    name: 'Second Shop', mobileNumber: '+91 90000 00002', labelName: 'Second Shop',
    email: 'second-shop@example.test', password: 'second-shop-password', roleId: role.json().id,
  }, admin);
  assert.equal(createdClient.status, 201, createdClient.body);
  const firstClientId = 'ad1b49d5-92d1-47af-a09a-5a16efc6c061';
  const secondClientId = createdClient.json().id as string;
  const headers = (clientId: string) => ({ 'X-Act-As-Client': clientId });
  const firstCustomer = await post(app, '/customers', customerInput, admin, headers(firstClientId));
  const secondCustomer = await post(app, '/customers', { name: 'Second Tenant Customer', phone: '+91 98765-43211' }, admin, headers(secondClientId));
  assert.equal(firstCustomer.status, 201, firstCustomer.body);
  assert.equal(secondCustomer.status, 201, secondCustomer.body);
  assert.equal(firstCustomer.json().srno, 1);
  assert.equal(secondCustomer.json().srno, 1);
  assert.equal(secondCustomer.json().address, '');
  assert.equal((await request(app, api + '/customers/next-srno', { token: admin, headers: headers(firstClientId) })).json().nextSrno, 2);
  const anotherFirstClientCustomer = await post(app, '/customers', { ...customerInput, name: 'First Tenant Second', phone: '+91 98765-43219' }, admin, headers(firstClientId));
  assert.equal(anotherFirstClientCustomer.json().srno, 2);
  const duplicatePhoneSameClient = await post(app, '/customers', { name: 'Duplicate Phone', phone: '919876543210' }, admin, headers(firstClientId));
  assert.equal(duplicatePhoneSameClient.status, 409);
  assert.equal(duplicatePhoneSameClient.json().error.code, 'CUSTOMER_PHONE_EXISTS');
  assert.equal((await request(app, api + '/customers/next-srno', { token: admin, headers: headers(firstClientId) })).json().nextSrno, 3);
  assert.equal((await request(app, api + '/customers/next-srno', { token: admin, headers: headers(secondClientId) })).json().nextSrno, 2);
  assert.equal((await request(app, api + '/customers', { token: admin, headers: headers(firstClientId) })).json().pagination.totalItems, 2);
  assert.equal((await request(app, api + '/customers', { token: admin, headers: headers(secondClientId) })).json().pagination.totalItems, 1);
  assert.equal((await request(app, api + '/customers/' + firstCustomer.json().id, { token: admin, headers: headers(secondClientId) })).status, 404);
  const crossTenantOrder = await post(app, '/orders', {
    customerId: firstCustomer.json().id, fulfillmentDate: '2026-12-20',
  }, admin, headers(secondClientId));
  assert.equal(crossTenantOrder.status, 404);
  const scopedOrder = await post(app, '/orders', {
    customerId: secondCustomer.json().id, fulfillmentDate: '2026-12-20',
  }, admin, headers(secondClientId));
  assert.equal(scopedOrder.status, 201, scopedOrder.body);
  assert.equal((await request(app, api + '/orders', { token: admin, headers: headers(firstClientId) })).json().pagination.totalItems, 0);
  assert.equal((await request(app, api + '/orders', { token: admin, headers: headers(secondClientId) })).json().pagination.totalItems, 1);
});

test('orders enforce status transitions, customer ownership, privacy, and overview totals', async (t) => {
  const setup = fixture(t);
  const { app, service } = setup;
  const admin = await adminSession(setup);
  const customer = (await post(app, '/customers', customerInput, admin)).json();
  const another = (await post(app, '/customers', { ...customerInput, name: 'Other Customer', phone: '+91 98765-43212' }, admin)).json();
  await service.provision('client@example.test', password, 'client', customer.id);
  const client = (await post(app, '/auth/login', { email: 'client@example.test', password, role: 'client' })).json().token;
  const orderInput = { customerId: customer.id, fulfillmentDate: '2026-12-15', notes: 'Private fitting note' };
  const created = await post(app, '/orders', orderInput, admin, { 'Idempotency-Key': 'order-key-001' });
  assert.equal(created.status, 201, created.body);
  const id = created.json().id;
  assert.equal(created.json().srno, 1);
  assert.equal(created.json().orderNumber, 'TL-000001');
  assert.equal(created.json().paymentStatus, 'unpaid');
  assert.equal(created.json().paymentMode, '');
  assert.equal(created.json().totalAmount, null);
  assert.equal(created.json().paymentAmount, null);
  assert.equal((await post(app, '/orders', orderInput, admin, { 'Idempotency-Key': 'order-key-001' })).json().id, id);
  const prePaid = await post(app, '/orders', {
    ...orderInput, fulfillmentDate: '2026-12-16', paymentStatus: 'partial', paymentMode: '  UPI  ',
  }, admin);
  assert.equal(prePaid.status, 201, prePaid.body);
  assert.equal(prePaid.json().paymentStatus, 'partial');
  assert.equal(prePaid.json().paymentMode, 'UPI');
  const anotherOrder = await post(app, '/orders', { ...orderInput, customerId: another.id, fulfillmentDate: '2026-12-13' }, admin);
  assert.equal(anotherOrder.json().overdue, true);
  const hidden = await request(app, anotherOrder.headers.location, { token: client });
  assert.equal(hidden.status, 404);
  assert.equal((await post(app, '/orders', orderInput, client)).status, 403);
  assert.equal((await request(app, api + '/customers', { token: client })).status, 403);
  assert.equal((await request(app, api + '/overview', { token: client })).status, 403);
  const mine = await request(app, api + '/orders', { token: client });
  assert.equal(mine.json().pagination.totalItems, 2);
  assert.equal(mine.json().items[0].id, id);
  assert.equal(mine.json().items[0].createdAt, created.json().createdAt);
  assert.equal(mine.json().items[0].paymentStatus, 'unpaid');
  assert.equal(mine.json().items[0].paymentMode, '');
  const ownOrder = await request(app, created.headers.location, { token: client });
  assert.equal(ownOrder.status, 200);
  assert.equal(ownOrder.json().createdAt, created.json().createdAt);
  assert.equal(ownOrder.json().paymentStatus, 'unpaid');
  assert.equal(ownOrder.json().paymentMode, '');
  for (const property of ['notes', 'clientId', 'customerId', 'customerName', 'updatedAt']) {
    assert.equal(property in mine.json().items[0], false);
    assert.equal(property in ownOrder.json(), false);
  }
  const patchBody = (body: Record<string, unknown>, token = admin) =>
    request(app, created.headers.location, { method: 'PATCH', body, token });
  const patch = (status: string, token = admin) => patchBody({ status }, token);
  assert.equal((await patchBody({})).status, 400);
  assert.equal((await patchBody({ paymentStatus: 'invalid' })).status, 400);
  assert.equal((await patchBody({ paymentMode: 'x'.repeat(61) })).status, 400);
  assert.equal((await patchBody({ paymentStatus: 'paid', paymentMode: 'Cash' }, client)).status, 403);
  assert.equal((await patchBody({ totalAmount: 150000, paymentAmount: 50000 }, client)).status, 403);
  const paymentUpdated = await patchBody({ paymentStatus: 'partial', paymentMode: '  Cash  ' });
  assert.equal(paymentUpdated.status, 200, paymentUpdated.body);
  assert.equal(paymentUpdated.json().status, 'received');
  assert.equal(paymentUpdated.json().paymentStatus, 'partial');
  assert.equal(paymentUpdated.json().paymentMode, 'Cash');
  const jumped = await patch('ready');
  assert.equal(jumped.status, 200);
  assert.equal(jumped.json().status, 'ready');
  assert.equal((await patch('in_progress', client)).status, 403);
  const advanced = await patchBody({ status: 'in_progress', paymentStatus: 'paid', paymentMode: 'UPI', notes: 'Updated fitting note', fulfillmentDate: '2026-12-18' });
  assert.equal(advanced.json().status, 'in_progress');
  assert.equal(advanced.json().paymentStatus, 'paid');
  assert.equal(advanced.json().paymentMode, 'UPI');
  assert.equal(advanced.json().notes, 'Updated fitting note');
  assert.equal(advanced.json().fulfillmentDate, '2026-12-18');
  assert.equal((await patchBody({ fulfillmentDate: '2026-12-15' })).json().fulfillmentDate, '2026-12-15');
  assert.equal((await patch('in_progress')).status, 200);
  assert.equal((await request(app, api + '/orders?status=in_progress&q=000001', { token: admin })).json().items.length, 1);
  assert.equal((await request(app, api + '/orders?customerId=' + customer.id, { token: admin })).json().items.length, 2);
  assert.equal((await request(app, api + '/orders?q=sharma', { token: admin })).json().items.length, 2);
  assert.equal((await request(app, api + '/orders?q=sharma', { token: client })).json().items.length, 0);
  const overview = (await request(app, api + '/overview', { token: admin })).json();
  assert.deepEqual({ ...overview, upcomingOrders: overview.upcomingOrders.map((item: { id: string }) => item.id) }, {
    timezone: 'Asia/Kolkata', today: '2026-12-14', weekStart: '2026-12-14', weekEnd: '2026-12-20',
    totalCustomers: 2, openOrders: 3, overdueOrders: 1, dueThisWeek: 2, upcomingOrders: [id, prePaid.json().id],
  });
  const upcomingPage1 = (await request(app, api + '/orders?bucket=upcoming&page=1&pageSize=1', { token: admin })).json();
  assert.equal(upcomingPage1.pagination.totalItems, 2);
  assert.equal(upcomingPage1.items[0].id, id);
  const upcomingPage2 = (await request(app, api + '/orders?bucket=upcoming&page=2&pageSize=1', { token: admin })).json();
  assert.equal(upcomingPage2.items[0].id, prePaid.json().id);
  const overdueBucket = (await request(app, api + '/orders?bucket=overdue', { token: admin })).json();
  assert.equal(overdueBucket.pagination.totalItems, 1);
  assert.equal(overdueBucket.items[0].id, anotherOrder.json().id);
  assert.equal((await patch('ready')).status, 200);
  assert.equal((await patch('collected')).status, 200);
  assert.equal((await request(app, api + '/orders?bucket=upcoming', { token: admin })).json().pagination.totalItems, 1);
  assert.equal((await request(app, api + '/overview', { token: admin })).json().openOrders, 2);
});

test('orders store the total and cumulative payment independently and enforce payment status', { timeout: 5000 }, async (t) => {
  const setup = fixture(t);
  const { app, stores } = setup;
  const token = await adminSession(setup);
  const customer = (await post(app, '/customers', customerInput, token)).json();
  const input = { customerId: customer.id, fulfillmentDate: '2026-12-17', totalAmount: 150050 };
  const headers = { 'Idempotency-Key': 'order-amounts-001' };
  const created = await post(app, '/orders', input, token, headers);
  assert.equal(created.status, 201, created.body);
  assert.equal(created.json().totalAmount, 150050);
  assert.equal(created.json().paymentAmount, 0);
  assert.equal((await post(app, '/orders', { ...input, paymentAmount: 0 }, token, headers)).json().id, created.json().id);
  assert.equal((await post(app, '/orders', { ...input, totalAmount: 150051 }, token, headers)).status, 409);
  const upfront = await post(app, '/orders', { ...input, paymentStatus: 'partial', paymentAmount: 12000 }, token);
  assert.equal(upfront.status, 201, upfront.body);
  assert.equal(upfront.json().paymentAmount, 12000);
  assert.equal((await post(app, '/orders', { ...input, totalAmount: 1.5 }, token)).status, 400);
  const patch = (body: Record<string, unknown>, path = created.headers.location) =>
    request(app, path, { method: 'PATCH', body, token });

  for (const body of [
    { paymentStatus: 'partial' },
    { paymentStatus: 'partial', paymentAmount: 150050 },
    { paymentStatus: 'paid', paymentAmount: 150049 },
    { paymentStatus: 'paid', paymentAmount: 150051 },
    { paymentAmount: 1 },
    { paymentAmount: -1 },
  ]) {
    const invalid = await patch(body);
    assert.equal(invalid.status, 400, invalid.body);
    assert.equal(invalid.json().error.fields[0].field, 'paymentAmount');
  }
  const partial = await patch({ paymentStatus: 'partial', paymentAmount: 40025, paymentMode: 'UPI' });
  assert.equal(partial.status, 200, partial.body);
  assert.equal(partial.json().totalAmount, 150050);
  assert.equal(partial.json().paymentAmount, 40025);
  assert.equal(partial.json().status, 'received');
  assert.equal((await patch({ totalAmount: 30000 })).status, 400);
  assert.equal((await patch({ paymentAmount: 70025 })).json().paymentAmount, 70025);
  const paid = await patch({ paymentStatus: 'paid', paymentAmount: 150050 });
  assert.equal(paid.status, 200, paid.body);
  assert.equal(paid.json().paymentAmount, 150050);
  const reloaded = await request(app, created.headers.location, { token });
  assert.equal(reloaded.json().paymentAmount, 150050);
  assert.equal(reloaded.json().totalAmount, 150050);
  assert.equal((await patch({ paymentStatus: 'unpaid' })).json().paymentAmount, 0);

  const legacy = await post(app, '/orders', {
    customerId: customer.id, fulfillmentDate: input.fulfillmentDate, paymentStatus: 'partial',
  }, token);
  assert.equal(legacy.json().paymentAmount, null);
  assert.equal((await patch({ notes: 'Fitting note' }, legacy.headers.location)).status, 200);
  assert.equal((await patch({ totalAmount: input.totalAmount }, legacy.headers.location)).status, 400);
  assert.equal((await patch({ totalAmount: input.totalAmount, paymentAmount: 12000 }, legacy.headers.location)).json().paymentAmount, 12000);

  await patch({ paymentStatus: 'partial', paymentAmount: 20000 });
  const update = stores.orders.update;
  const barrier = Promise.withResolvers<void>();
  let waiting = 0;
  stores.orders.update = async (...args) => {
    if (++waiting === 2) barrier.resolve();
    await barrier.promise;
    return update(...args);
  };
  const concurrent = await Promise.all([
    patch({ totalAmount: 50000 }),
    patch({ paymentStatus: 'paid', paymentAmount: 150050 }),
  ]);
  assert.deepEqual(concurrent.map((result) => result.status).sort(), [200, 409]);
  assert.equal(concurrent.find((result) => result.status === 409)?.json().error.code, 'ORDER_CHANGED');
});

test('typical input and infrastructure failures return a consistent safe error', async (t) => {
  const setup = fixture(t);
  const { app, stores, customers, logs } = setup;
  const token = await adminSession(setup);
  const cases = [
    [request(app, api + '/customers'), 401, 'UNAUTHENTICATED'],
    [request(app, api + '/customers?pageSize=101', { token }), 400, 'VALIDATION_ERROR'],
    [request(app, api + '/customers?page=one', { token }), 400, 'VALIDATION_ERROR'],
    [request(app, api + '/customers/%ZZ', { token }), 400, 'VALIDATION_ERROR'],
    [request(app, api + '/orders', { token, method: 'POST', raw: '{' }), 400, 'INVALID_JSON'],
    [request(app, api + '/orders', { token, method: 'POST' }), 415, 'UNSUPPORTED_MEDIA_TYPE'],
    [post(app, '/orders', { customerId: randomUUID(), fulfillmentDate: '2026-02-30' }, token), 400, 'VALIDATION_ERROR'],
    [post(app, '/orders', { customerId: randomUUID(), fulfillmentDate: '2026-12-15' }, token), 404, 'NOT_FOUND'],
    [post(app, '/customers', { ...customerInput, phone: '1------' }, token), 400, 'VALIDATION_ERROR'],
    [post(app, '/customers', { ...customerInput, address: 'a'.repeat(17000) }, token), 413, 'PAYLOAD_TOO_LARGE'],
    [post(app, '/customers', { ...customerInput, secret: 'nope' }, token), 400, 'VALIDATION_ERROR'],
  ] as const;
  for (const [pending, status, code] of cases) {
    const result = await pending;
    assert.equal(result.status, status, result.body);
    assert.equal(result.json().error.code, code);
  }
  stores.customers.create = async () => { throw new Error('Injected database unavailable'); };
  const failed = await post(app, '/customers', customerInput, token, { 'Idempotency-Key': 'broken-db-001' });
  assert.deepEqual(failed.json(), { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
  assert.equal(failed.status, 500);
  assert.equal(logs.length, 1);
  assert.equal(customers.size, 0);
});

test('login rate limiting and browser preflight are confined to the configured policy', async (t) => {
  const { app, advance } = fixture(t);
  for (let i = 0; i < 10; i++) assert.equal((await post(app, '/auth/login', {})).status, 400);
  const limited = await post(app, '/auth/login', {});
  assert.equal(limited.status, 429);
  assert.equal(limited.headers['retry-after'], '60');
  advance(60000);
  assert.equal((await post(app, '/auth/login', {})).status, 400);
  const preflight = (origin: string) => request(app, api + '/orders', {
    method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
  });
  const allowed = await preflight('http://localhost:8081');
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:8081');
  assert.equal((await preflight('http://example.test')).status, 403);
});

test('Scalar loads the live OpenAPI contract and its schemas match examples and live responses', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const health = await request(app, '/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.json(), { status: 'ok' });
  const doc = await request(app, '/docs');
  assert.equal(doc.status, 200);
  assert.match(doc.body, /@scalar\/api-reference@1\.86\.1/);
  assert.match(doc.body, /\/docs\/init\.js/);
  const initializer = await request(app, '/docs/init.js');
  let embedded: unknown;
  runInNewContext(initializer.body, { window: { location: { origin: 'http://localhost:4000' }, Scalar: {
    createApiReference: (element: string, options: { content: string; baseServerURL: string; persistAuth: boolean; proxyUrl?: string; url?: string }) => {
      assert.equal(element, '#api-reference');
      assert.equal(options.persistAuth, false);
      assert.equal(options.proxyUrl, undefined);
      assert.equal(options.url, undefined);
      assert.equal(options.baseServerURL, 'http://localhost:4000');
      embedded = JSON.parse(options.content);
    },
  } } });
  assert.equal(initializer.headers['cache-control'], 'no-store');
  const specResponse = await request(app, '/openapi.json');
  assert.equal(specResponse.status, 200);
  const spec = specResponse.json();
  assert.deepEqual(embedded, spec);
  assert.equal(spec.openapi, '3.1.0');
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert.equal(spec.paths['/api/v1/auth/bootstrap/admin'], undefined);
  assert.equal(spec.components.securitySchemes.adminBootstrapKey, undefined);

  const validate = schemaValidator();
  const definitions = spec.components.schemas;
  const compile = (schema: Schema) => validate.compile(
    JSON.parse(JSON.stringify({ $defs: definitions, ...schema }).replaceAll('#/components/schemas/', '#/$defs/')),
  );
  for (const name of Object.keys(definitions)) compile({ $ref: '#/$defs/' + name });

  const ids = new Set<string>();
  for (const [path, methods] of Object.entries(spec.paths as Record<string, Record<string, any>>)) {
    for (const [method, operation] of Object.entries(methods)) {
      assert.ok(['get', 'post', 'patch', 'delete'].includes(method), method);
      assert.ok(path.startsWith('/'));
      assert.ok(operation.operationId && !ids.has(operation.operationId));
      ids.add(operation.operationId);
      assert.ok(spec.tags.some((tag: { name: string }) => tag.name === operation.tags[0]));
      assert.ok(Object.keys(operation.responses).some((code) => code.startsWith('2')));
      for (const parameter of operation.parameters ?? []) compile(parameter.schema);
      const checkContent = (item: any) => {
        const content = item?.content?.['application/json'];
        if (!content) return;
        const check = compile(content.schema);
        assert.equal(check(content.example), true, JSON.stringify(check.errors));
      };
      checkContent(operation.requestBody);
      for (const value of Object.values(operation.responses)) checkContent(value);
      for (const [name] of path.matchAll(/\{\w+\}/g)) {
        assert.ok(operation.parameters?.some((parameter: { name: string; required: boolean; in: string }) =>
          parameter.name === name.slice(1, -1) && parameter.in === 'path' && parameter.required));
      }
    }
  }
  assert.equal(ids.size, 35);
  const token = await adminSession(setup);
  const created = await post(app, '/customers', customerInput, token);
  assert.equal(compile({ $ref: '#/$defs/Customer' })(created.json()), true);
  const order = await post(app, '/orders', {
    customerId: created.json().id, fulfillmentDate: '2026-12-17', totalAmount: 125000,
  }, token);
  assert.equal(order.status, 201, order.body);
  assert.equal(compile({ $ref: '#/$defs/AdminOrder' })(order.json()), true);
  const updated = await request(app, order.headers.location, {
    method: 'PATCH', body: { paymentStatus: 'partial', paymentAmount: 50000 }, token,
  });
  assert.equal(updated.status, 200, updated.body);
  assert.equal(compile({ $ref: '#/$defs/AdminOrder' })(updated.json()), true);
  const list = await request(app, api + '/orders', { token });
  assert.equal(compile({ $ref: '#/$defs/OrderPage' })(list.json()), true);
  const overview = await request(app, api + '/overview', { token });
  assert.equal(compile({ $ref: '#/$defs/Overview' })(overview.json()), true);

  const production = createApp({ stores: setup.stores, config: configFrom({ NODE_ENV: 'production' }) });
  assert.equal((await request(production, '/docs')).status, 404);
  assert.equal((await request(production, '/openapi.json')).status, 404);
});

test('the temporary admin route is absent by default and validates its key and payload when enabled', async (t) => {
  const path = '/auth/bootstrap/admin';
  const input = { email: 'bootstrap@example.test', password };
  const disabled = fixture(t);
  assert.equal((await post(disabled.app, path, input)).status, 404);
  assert.throws(() => configFrom({ ADMIN_BOOTSTRAP_KEY: 'short-key' }), /32 to 128/);

  const secret = 'test-bootstrap-key-only-00000000000000000000';
  const { app, stores } = fixture(t, { adminBootstrapKey: secret });
  const headers = { 'X-Admin-Bootstrap-Key': secret };
  const denied = await post(app, path, input, undefined, { 'X-Admin-Bootstrap-Key': 'wrong' });
  assert.equal(denied.status, 403);
  assert.equal(denied.json().error.code, 'ADMIN_BOOTSTRAP_FORBIDDEN');
  assert.equal((await post(app, path, input)).status, 403);
  assert.equal(await stores.auth.findByEmail(input.email), undefined);
  assert.equal((await post(app, path, { ...input, password: 'weak' }, undefined, headers)).status, 400);
  assert.equal((await post(app, path, { ...input, role: 'client' }, undefined, headers)).status, 400);

  const created = await post(app, path, input, undefined, headers);
  assert.equal(created.status, 201, created.body);
  assert.deepEqual(Object.keys(created.json()).sort(), ['customerId', 'email', 'id', 'role']);
  assert.equal(created.json().role, 'admin');
  assert.equal(created.json().customerId, null);
  const duplicate = await post(app, path, input, undefined, headers);
  assert.equal(duplicate.status, 409);
  const login = await post(app, '/auth/login', { ...input, role: 'admin' });
  assert.equal(login.status, 200);
  assert.equal(login.json().account.id, created.json().id);

  const docs = await request(app, '/openapi.json');
  const spec = docs.json();
  assert.ok(spec.paths[api + path].post.responses[201]);
  assert.equal(spec.paths[api + path].post.summary, 'Create admin (temporary)');
  assert.deepEqual(spec.paths[api + path].post.security, [{ adminBootstrapKey: [] }]);
  assert.equal(spec.components.securitySchemes.adminBootstrapKey.name, 'X-Admin-Bootstrap-Key');
  assert.doesNotMatch(docs.body, new RegExp(secret));
  const initializer = await request(app, '/docs/init.js');
  assert.match(initializer.body, /Create admin \(temporary\)/);
  assert.doesNotMatch(initializer.body, new RegExp(secret));
});

test('Scalar can load a local bundle without requesting a CDN', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'threadline-scalar-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const { stores, config } = fixture(t);
  const app = createApp({ stores, config: { ...config, scalarAssetDirectory: directory } });
  const html = await request(app, '/docs');
  assert.match(html.body, /src="\/docs\/scalar\.js"/);
  assert.doesNotMatch(html.body, /cdn\.jsdelivr\.net/);
  assert.equal((await request(app, '/docs/scalar.js')).status, 404);
  writeFileSync(join(directory, 'standalone.js'), 'window.Scalar = {};');
  const asset = await request(app, '/docs/scalar.js');
  assert.equal(asset.status, 200);
  assert.match(asset.headers['content-type'], /javascript/);
  assert.equal(asset.body, 'window.Scalar = {};');
});

test('features, roles, and clients enforce dynamic permissions for clients and admin switching', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);

  const featuresBefore = await request(app, api + '/features', { token: admin });
  assert.equal(featuresBefore.status, 200);
  assert.deepEqual(
    featuresBefore.json().items.map((item: { key: string }) => item.key).sort(),
    ['clients', 'customer_approval', 'customers', 'features', 'orders', 'overview', 'roles', 'tasks'],
  );

  const customFeature = await post(app, '/features', { name: 'Tailor Notes' }, admin);
  assert.equal(customFeature.status, 201, customFeature.body);
  assert.equal(customFeature.json().key, 'tailor_notes');
  assert.deepEqual(customFeature.json().actions, ['read', 'create', 'edit', 'delete']);

  const role = await post(app, '/roles', {
    name: 'Branch Staff',
    permissions: [
      { featureKey: 'orders', read: true, create: true, edit: false, delete: false },
      { featureKey: 'customers', read: true, create: true, edit: false, delete: false },
    ],
  }, admin);
  assert.equal(role.status, 201, role.body);

  const clientCreated = await post(app, '/clients', {
    name: 'Meera Boutique',
    mobileNumber: '+91 98765 00001',
    labelName: 'Jaipur South',
    email: 'meera@example.test',
    password: 'client-password-1',
    roleId: role.json().id,
  }, admin);
  assert.equal(clientCreated.status, 201, clientCreated.body);
  assert.equal(clientCreated.json().roleName, 'Branch Staff');

  const clientLogin = await post(app, '/auth/login', {
    email: 'meera@example.test',
    password: 'client-password-1',
    role: 'client',
  });
  assert.equal(clientLogin.status, 200, clientLogin.body);
  const clientToken = clientLogin.json().token as string;
  assert.equal(clientLogin.json().account.rbacRoleName, 'Branch Staff');

  assert.equal((await request(app, api + '/orders', { token: clientToken })).status, 200);
  assert.equal((await request(app, api + '/customers', { token: clientToken })).status, 200);
  assert.equal((await request(app, api + '/overview', { token: clientToken })).status, 403);

  const actAsHeaders = { 'X-Act-As-Client': clientCreated.json().id };
  const customer = (await post(app, '/customers', customerInput, admin, actAsHeaders)).json();
  const orderCreated = await post(app, '/orders', { customerId: customer.id, fulfillmentDate: '2026-12-18' }, clientToken);
  assert.equal(orderCreated.status, 201, orderCreated.body);

  const editDenied = await request(app, api + '/orders/' + orderCreated.json().id, {
    method: 'PATCH',
    body: { status: 'in_progress' },
    token: clientToken,
  });
  assert.equal(editDenied.status, 403);

  assert.equal((await request(app, api + '/orders', { token: admin, headers: actAsHeaders })).status, 200);
  assert.equal((await request(app, api + '/overview', { token: admin, headers: actAsHeaders })).status, 403);
  assert.equal((await post(app, '/customers', { ...customerInput, phone: '+91 98765-43213' }, admin, actAsHeaders)).status, 201);

  const clientPatched = await request(app, api + '/clients/' + clientCreated.json().id, {
    method: 'PATCH',
    body: { labelName: 'Sunrise Tailors' },
    token: admin,
  });
  assert.equal(clientPatched.status, 200);
  assert.equal(clientPatched.json().labelName, 'Sunrise Tailors');

  const clientDeleted = await request(app, api + '/clients/' + clientCreated.json().id, {
    method: 'DELETE',
    token: admin,
  });
  assert.equal(clientDeleted.status, 204);
});

test('customer app enforces verification, separates active and completed/cancelled orders, and sends push notifications', async (t) => {
  const setup = fixture(t, { publicApiUrl: 'https://api.example.test', pushMediaSecret: 'test-media-secret' });
  const { app, stores, pushMessages, pushSender, clock, advance } = setup;
  const admin = await adminSession(setup);
  const clientHeaders = { 'X-Act-As-Client': 'ad1b49d5-92d1-47af-a09a-5a16efc6c061' };
  const clientId = clientHeaders['X-Act-As-Client'];

  // Unknown customer cannot log in
  const unknownLogin = await post(app, '/customer-auth/login', { clientId, phone: '+91 98765-43210' });
  assert.equal(unknownLogin.status, 403);
  assert.equal(unknownLogin.json().error.code, 'CUSTOMER_NOT_VERIFIED');

  // Admin creates unverified customer by default
  const createdCustomer = await post(app, '/customers', customerInput, admin, clientHeaders);
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.json().id as string;
  assert.equal(createdCustomer.json().verified, false);

  // Unverified customer cannot log in
  const unverifiedLogin = await post(app, '/customer-auth/login', { clientId, phone: '9876543210' });
  assert.equal(unverifiedLogin.status, 403);
  assert.equal(unverifiedLogin.json().error.code, 'CUSTOMER_NOT_VERIFIED');

  // Admin verifies customer
  const verifiedCustomer = await request(app, api + '/customers/' + customerId, {
    method: 'PATCH',
    body: { ...customerInput, verified: true },
    token: admin,
    headers: clientHeaders,
  });
  assert.equal(verifiedCustomer.status, 200, verifiedCustomer.body);
  assert.equal(verifiedCustomer.json().verified, true);

  // Verified customer logs in
  const customerLogin = await post(app, '/customer-auth/login', { clientId, phone: '9876543210' });
  assert.equal(customerLogin.status, 200, customerLogin.body);
  const customerToken = customerLogin.json().token as string;
  assert.equal(customerLogin.json().customer.id, customerId);

  // Register Expo push token
  const pushRes = await post(app, '/customer-auth/push-token', { expoPushToken: 'ExponentPushToken[abc123456789]' }, customerToken);
  assert.equal(pushRes.status, 200, pushRes.body);

  // Create two orders: one active -> ready (with thumbnail), one cancelled
  const sampleThumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  const activeOrderRes = await post(app, '/orders', {
    customerId, fulfillmentDate: '2026-12-18', notes: 'Sherwani', thumbnailImage: sampleThumb,
  }, admin, clientHeaders);
  assert.equal(activeOrderRes.status, 201);
  assert.equal(activeOrderRes.json().thumbnailImage, sampleThumb);
  const activeOrderId = activeOrderRes.json().id as string;

  const cancelledOrderRes = await post(app, '/orders', { customerId, fulfillmentDate: '2026-12-19', notes: 'Kurta' }, admin, clientHeaders);
  assert.equal(cancelledOrderRes.status, 201);
  const cancelledOrderId = cancelledOrderRes.json().id as string;

  // Admin updates status -> triggers Expo push notification
  const readyPatch = await request(app, api + '/orders/' + activeOrderId, {
    method: 'PATCH', body: { status: 'ready' }, token: admin, headers: clientHeaders,
  });
  assert.equal(readyPatch.status, 200);
  assert.equal(pushMessages.length, 1);
  assert.equal(pushMessages[0].to, 'ExponentPushToken[abc123456789]');
  assert.match(pushMessages[0].body, /ready to be picked up/i);
  assert.match(String(pushMessages[0].data?.imageUrl), /^https:\/\/api\.example\.test\/api\/v1\/customer-auth\/orders\/.+\/thumbnail\?sig=/);
  assert.equal(pushMessages[0].data?.totalAmount, undefined);

  const cancelPatch = await request(app, api + '/orders/' + cancelledOrderId, {
    method: 'PATCH', body: { status: 'cancelled' }, token: admin, headers: clientHeaders,
  });
  assert.equal(cancelPatch.status, 200);
  assert.equal(pushMessages.length, 2);
  assert.match(pushMessages[1].body, /cancelled/i);

  // Customer tabs: active vs history (collected/cancelled)
  const activeList = await request(app, api + '/customer-auth/orders?tab=active', { token: customerToken });
  assert.equal(activeList.status, 200);
  assert.equal(activeList.json().items.length, 1);
  assert.equal(activeList.json().items[0].id, activeOrderId);

  const historyList = await request(app, api + '/customer-auth/orders?tab=history', { token: customerToken });
  assert.equal(historyList.status, 200);
  assert.equal(historyList.json().items.length, 1);
  assert.equal(historyList.json().items[0].id, cancelledOrderId);

  // Daily ready reminder skips the same day (already notified when marked ready), then sends once per day afterwards
  const pushService = new PushNotificationService(stores.customers, stores.orders, clock, 'Asia/Kolkata', pushSender);
  assert.equal(await pushService.sendDailyReadyReminders(), 0);
  assert.equal(pushMessages.length, 2);

  // Next day sends daily ready reminder
  advance(24 * 60 * 60 * 1000);
  const sendError = new Error('FCM rejected the message');
  const loggedErrors: unknown[] = [];
  const failingPushService = new PushNotificationService(
    stores.customers, stores.orders, clock, 'Asia/Kolkata',
    async () => { throw sendError; },
    (error) => loggedErrors.push(error),
  );
  assert.equal(await failingPushService.sendDailyReadyReminders(), 0);
  assert.deepEqual(loggedErrors, [sendError]);
  assert.equal(await pushService.sendDailyReadyReminders(), 1);
  assert.equal(pushMessages.length, 3);
  assert.match(pushMessages[2].body, /ready to be picked up/i);

  // Same day does not duplicate
  assert.equal(await pushService.sendDailyReadyReminders(), 0);
  assert.equal(pushMessages.length, 3);

  // Signed order thumbnail endpoint serves image bytes for valid signature and rejects invalid signatures
  const validSig = signOrderThumbnail(activeOrderId, readyPatch.json().updatedAt as string, 'test-media-secret');
  const thumbOk = await request(app, `${api}/customer-auth/orders/${activeOrderId}/thumbnail?sig=${validSig}`, {});
  assert.equal(thumbOk.status, 200);
  assert.equal(thumbOk.headers['content-type'], 'image/jpeg');

  const thumbBad = await request(app, `${api}/customer-auth/orders/${activeOrderId}/thumbnail?sig=${'0'.repeat(64)}`, {});
  assert.equal(thumbBad.status, 403);
});

test('admin can update client email and password with whitespace trimming and duplicate protection', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);

  const roleRes = await request(app, api + '/roles', {
    method: 'POST',
    body: { name: 'Manager', permissions: [{ featureKey: 'orders', read: true, create: true, edit: true, delete: false }] },
    token: admin,
  });
  assert.equal(roleRes.status, 201);
  const roleId = roleRes.json().id as string;

  const clientRes = await request(app, api + '/clients', {
    method: 'POST',
    body: {
      name: 'First Shop',
      mobileNumber: '+91 9811111111',
      labelName: 'Main Branch',
      email: 'first.shop@example.com',
      password: 'initial-password',
      roleId,
    },
    token: admin,
  });
  assert.equal(clientRes.status, 201);
  const clientId = clientRes.json().id as string;

  // Reject whitespace-padded short password
  const badPassword = await request(app, api + '/clients/' + clientId, {
    method: 'PATCH',
    body: { password: '  short   ' },
    token: admin,
  });
  assert.equal(badPassword.status, 400);
  assert.equal(badPassword.json().error.code, 'VALIDATION_ERROR');

  // Reject duplicate email (existing admin email)
  const duplicateEmail = await request(app, api + '/clients/' + clientId, {
    method: 'PATCH',
    body: { email: 'owner@example.test' },
    token: admin,
  });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicateEmail.json().error.code, 'ACCOUNT_EXISTS');

  // Update email and password with leading/trailing spaces on password -> trimmed on save
  const updated = await request(app, api + '/clients/' + clientId, {
    method: 'PATCH',
    body: { email: 'Updated.Shop@Example.com', password: '  new-secret-123  ' },
    token: admin,
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json().email, 'updated.shop@example.com');

  // Can sign in with the trimmed email and trimmed password
  const loginRes = await post(app, '/auth/login', {
    email: 'updated.shop@example.com',
    password: 'new-secret-123',
    role: 'client',
  });
  assert.equal(loginRes.status, 200);
  assert.ok(typeof loginRes.json().token === 'string' && loginRes.json().token.length > 0);
});

test('GET /api/v1/customers filters by verified status per client', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);

  const roleRes = await request(app, api + '/roles', {
    method: 'POST',
    body: { name: 'Staff', permissions: [{ featureKey: 'customers', read: true, create: true, edit: true, delete: false }] },
    token: admin,
  });
  assert.equal(roleRes.status, 201);
  const roleId = roleRes.json().id as string;

  const clientRes = await request(app, api + '/clients', {
    method: 'POST',
    body: {
      name: 'Approval Shop',
      mobileNumber: '9876543210',
      labelName: 'Approval Branch',
      email: 'approval.shop@example.com',
      password: 'client-password-1',
      roleId,
    },
    token: admin,
  });
  assert.equal(clientRes.status, 201);
  const clientHeaders = { 'X-Act-As-Client': clientRes.json().id as string };

  const pendingRes = await request(app, api + '/customers', {
    method: 'POST',
    body: { name: 'Pending Customer', phone: '9876543211', verified: false },
    token: admin,
    headers: { ...clientHeaders, 'Idempotency-Key': 'cust-pending-1' },
  });
  assert.equal(pendingRes.status, 201);

  const verifiedRes = await request(app, api + '/customers', {
    method: 'POST',
    body: { name: 'Verified Customer', phone: '9876543212', verified: true },
    token: admin,
    headers: { ...clientHeaders, 'Idempotency-Key': 'cust-verified-1' },
  });
  assert.equal(verifiedRes.status, 201);

  const onlyPending = await request(app, api + '/customers?verified=false', { token: admin, headers: clientHeaders });
  assert.equal(onlyPending.status, 200);
  assert.deepEqual(onlyPending.json().items.map((c: { name: string }) => c.name), ['Pending Customer']);

  const onlyVerified = await request(app, api + '/customers?verified=true', { token: admin, headers: clientHeaders });
  assert.equal(onlyVerified.status, 200);
  assert.deepEqual(onlyVerified.json().items.map((c: { name: string }) => c.name), ['Verified Customer']);
});

test('unregistered customer login with name creates pending approval request and logs in once verified', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);

  const roleRes = await request(app, api + '/roles', {
    method: 'POST',
    body: { name: 'Staff', permissions: [{ featureKey: 'customers', read: true, create: true, edit: true, delete: false }] },
    token: admin,
  });
  assert.equal(roleRes.status, 201);

  const clientRes = await request(app, api + '/clients', {
    method: 'POST',
    body: {
      name: 'Tailor Shop',
      mobileNumber: '9876543210',
      labelName: 'Main Shop',
      email: 'tailor.shop@example.com',
      password: 'client-password-1',
      roleId: roleRes.json().id as string,
    },
    token: admin,
  });
  assert.equal(clientRes.status, 201);
  const clientId = clientRes.json().id as string;
  const clientHeaders = { 'X-Act-As-Client': clientId };

  // Unregistered customer submits name + phone -> creates unverified customer & returns CUSTOMER_NOT_VERIFIED
  const pendingRes = await post(app, '/customer-auth/login', { clientId, phone: '9876501234', name: '  Riya Kapoor  ' });
  assert.equal(pendingRes.status, 403);
  assert.equal(pendingRes.json().error.code, 'CUSTOMER_NOT_VERIFIED');

  // Appears in admin pending approvals list
  const pendingList = await request(app, api + '/customers?verified=false', { token: admin, headers: clientHeaders });
  assert.equal(pendingList.status, 200);
  assert.equal(pendingList.json().items.length, 1);
  const customer = pendingList.json().items[0] as { id: string; name: string; phone: string };
  assert.equal(customer.name, 'Riya Kapoor');

  // Admin verifies the customer
  const verifyRes = await request(app, api + '/customers/' + customer.id, {
    method: 'PATCH',
    body: { name: customer.name, phone: customer.phone, verified: true },
    token: admin,
    headers: clientHeaders,
  });
  assert.equal(verifyRes.status, 200);

  // Customer logs in directly; provided name is ignored when already registered
  const loginRes = await post(app, '/customer-auth/login', { clientId, phone: '9876501234', name: 'Ignored Name' });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.json().customer.name, 'Riya Kapoor');
  assert.ok(typeof loginRes.json().token === 'string' && loginRes.json().token.length > 0);
});

test('features seed all core & approval modules, support editing active/bottom-tab/order, and are readable by clients', async (t) => {
  const setup = fixture(t);
  const { app } = setup;
  const admin = await adminSession(setup);

  const listRes = await request(app, api + '/features', { token: admin });
  assert.equal(listRes.status, 200);
  const keys = (listRes.json().items as Array<{ key: string }>).map((f) => f.key);
  for (const expected of ['overview', 'tasks', 'customers', 'orders', 'customer_approval', 'clients', 'roles', 'features']) {
    assert.ok(keys.includes(expected), `Expected ${expected} in seeded features`);
  }

  const approvalFeature = (listRes.json().items as Array<{ id: string; key: string }>).find((f) => f.key === 'customer_approval')!;
  const patchRes = await request(app, api + '/features/' + approvalFeature.id, {
    method: 'PATCH',
    body: { active: true, showInBottomTab: true, tabOrder: 1 },
    token: admin,
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.json().showInBottomTab, true);
  assert.equal(patchRes.json().tabOrder, 1);

  // Create a role + client and verify the client can GET /features
  const roleRes = await request(app, api + '/roles', {
    method: 'POST',
    body: { name: 'Viewer', permissions: [{ featureKey: 'orders', read: true, create: false, edit: false, delete: false }] },
    token: admin,
  });
  assert.equal(roleRes.status, 201);
  const clientRes = await request(app, api + '/clients', {
    method: 'POST',
    body: {
      name: 'Feature Shop',
      mobileNumber: '9876543210',
      labelName: 'Feature Branch',
      email: 'feature.shop@example.com',
      password: 'client-password-1',
      roleId: roleRes.json().id as string,
    },
    token: admin,
  });
  assert.equal(clientRes.status, 201);

  const clientLogin = await post(app, '/auth/login', {
    email: 'feature.shop@example.com',
    password: 'client-password-1',
    role: 'client',
  });
  assert.equal(clientLogin.status, 200);
  const clientFeatures = await request(app, api + '/features', { token: clientLogin.json().token as string });
  assert.equal(clientFeatures.status, 200);
  assert.ok(Array.isArray(clientFeatures.json().items));
});


