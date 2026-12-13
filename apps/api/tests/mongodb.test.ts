import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { shopDay } from '../src/calendar.js';
import { connectDatabase } from '../src/database/database.js';
import { createModels } from '../src/database/models.js';
import { createStores } from '../src/database/stores.js';
import { configFrom, env } from '../src/env.js';
import { AuthService } from '../src/features/auth/auth.service.js';
import { request } from './http-fixture.js';

test('environment config prefers MONGODB_URI and supports the existing DATABASE_PATH key', async () => {
  const legacy = 'mongodb://127.0.0.1:27017/threadline';
  assert.equal(configFrom({ DATABASE_PATH: legacy }).mongoUri, legacy);
  const configured = configFrom({ DATABASE_PATH: legacy, MONGODB_URI: 'mongodb://localhost/other', MONGODB_DB: 'shop' });
  assert.equal(configured.mongoUri, 'mongodb://localhost/other');
  assert.equal(configured.mongoDatabase, 'shop');
  assert.equal(configured.host, '0.0.0.0');
  assert.equal(configFrom({ HOST: '127.0.0.1' }).host, '127.0.0.1');
  await assert.rejects(connectDatabase(configFrom({ DATABASE_PATH: 'data/old.sqlite' })), /Set MONGODB_URI/);
});

test('the Mongoose schemas enforce required fields and declare unique, TTL, and retry indexes', async () => {
  const connection = mongoose.createConnection();
  try {
    const models = createModels(connection);
    await assert.rejects(new models.customers({ name: 'Example' }).validate(), /phone/);
    await assert.rejects(new models.orders({ status: 'unknown' }).validate(), /status/);
    const legacyOrder = new models.orders();
    assert.equal(legacyOrder.totalAmount, null);
    assert.equal(legacyOrder.paymentAmount, null);
    await legacyOrder.validate(['totalAmount', 'paymentAmount']);
    await assert.rejects(new models.orders({ paymentAmount: 0.5 }).validate(['paymentAmount']), /paymentAmount/);
    assert.ok(models.orders.schema.path('clientId'));
    assert.ok(models.accounts.schema.indexes().some(([key, options]) => key.email === 1 && options.unique));
    assert.ok(models.sessions.schema.indexes().some(([key, options]) => key.expiresAt === 1 && options.expireAfterSeconds === 0));
    for (const model of [models.customers, models.orders]) {
      assert.ok(model.schema.indexes().some(([key, options]) => key['retry.key'] === 1 && options.unique));
    }
  } finally {
    await connection.close();
  }
});

test('MongoDB repositories persist data and deduplicate concurrent creates', {
  skip: env.testMongoUri ? false : 'Set TEST_MONGODB_URI to run against an isolated MongoDB database.',
}, async () => {
  const config = { ...env, mongoUri: env.testMongoUri, mongoDatabase: 'threadline_test_' + randomUUID().replaceAll('-', '') };
  const database = await connectDatabase(config);
  try {
    const stores = createStores(database.models);
    const instant = new Date();
    const clock = () => instant;
    const service = new AuthService(stores.auth, clock);
    await service.provision('owner@example.test', 'fixture-only-password', 'admin', null);
    const testRoleId = randomUUID();
    const testClientId = 'ad1b49d5-92d1-47af-a09a-5a16efc6c061';
    await stores.roles.create({
      id: testRoleId, name: 'Mongo test shop', createdAt: instant.toISOString(), updatedAt: instant.toISOString(),
      permissions: ['overview', 'customers', 'orders'].map((featureKey) => ({
        featureKey, read: true, create: true, edit: true, delete: true,
      })),
    });
    await stores.clients.create({
      id: testClientId, name: 'Mongo test shop', mobileNumber: '0000000000', labelName: 'Mongo test shop',
      email: 'mongo-shop@example.test', roleId: testRoleId, roleName: 'Mongo test shop',
      accountId: randomUUID(), createdAt: instant.toISOString(), updatedAt: instant.toISOString(),
    });
    const app = createApp({ stores, config, clock });
    const login = await request(app, '/api/v1/auth/login', { method: 'POST', body: {
      email: 'owner@example.test', password: 'fixture-only-password',
    } });
    assert.equal(login.status, 200, login.body);
    const token = login.json().token;
    const create = (path: string, body: object, key: string) => request(app, path, {
      method: 'POST', body, token, headers: { 'Idempotency-Key': key },
    });
    const customerInput = { name: 'Test Customer', phone: '+91 00000 00000', address: 'Jaipur' };
    const customers = await Promise.all([create('/api/v1/customers', customerInput, 'customer-001'), create('/api/v1/customers', customerInput, 'customer-001')]);
    for (const result of customers) assert.equal(result.status, 201, result.body);
    const customerId = customers[0].json().id;
    assert.equal(customerId, customers[1].json().id);
    assert.equal(await database.models.customers.countDocuments(), 1);
    const orderInput = { customerId, fulfillmentDate: shopDay(instant, config.timezone),
      totalAmount: 175050, paymentStatus: 'partial', paymentAmount: 55050 };
    const orders = await Promise.all([create('/api/v1/orders', orderInput, 'new-order-001'), create('/api/v1/orders', orderInput, 'new-order-001')]);
    for (const result of orders) assert.equal(result.status, 201, result.body);
    assert.equal(orders[0].json().id, orders[1].json().id);
    assert.equal(await database.models.orders.countDocuments(), 1);
    const overview = await request(app, '/api/v1/overview', { token });
    assert.equal(overview.json().dueThisWeek, 1);
    const reopened = await connectDatabase(config);
    try {
      assert.equal((await createStores(reopened.models).customers.find(customerId))?.name, customerInput.name);
      const order = await createStores(reopened.models).orders.find(orders[0].json().id);
      assert.equal(order?.totalAmount, 175050);
      assert.equal(order?.paymentAmount, 55050);
    } finally {
      await reopened.close();
    }
  } finally {
    try {
      await database.connection.dropDatabase();
    } finally {
      await database.close();
    }
  }
});
