import { createWithRetry } from '../src/database/idempotency.js';
import type { RetryMetadata } from '../src/database/models.js';
import type { Stores } from '../src/database/stores.js';
import type { Client, Feature, RbacRole } from '../src/features/access/access.schema.js';
import type { Credential } from '../src/features/auth/auth.schema.js';
import type { Customer } from '../src/features/customers/customers.schema.js';
import type { Order } from '../src/features/orders/orders.schema.js';
import { ApiError } from '../src/http/errors.js';
import { pageResult } from '../src/http/pagination.js';

type MemoryRecord<T> = T & { retry?: RetryMetadata; expoPushToken?: string | null; lastReadyReminderDate?: string | null };

function retryStore<T>(items: Map<string, MemoryRecord<T>>) {
  const find = (filter: Record<string, string>) => [...items.values()].find((item) =>
    item.retry?.actorId === filter['retry.actorId'] && item.retry?.key === filter['retry.key']) ?? null;
  return {
    find: async (filter: Record<string, string>) => find(filter),
    clearExpired: async (filter: Record<string, string>, now: Date) => {
      const match = find(filter);
      if (match?.retry && match.retry.expiresAt <= now) delete match.retry;
    },
  };
}

export function createTestStores() {
  const credentials = new Map<string, Credential>();
  const sessions = new Map<string, { accountId: string; expiresAt: number }>();
  const customerSessions = new Map<string, { customerId: string; clientId: string; expiresAt: Date }>();
  const customers = new Map<string, MemoryRecord<Customer>>();
  const orders = new Map<string, MemoryRecord<Order>>();
  const features = new Map<string, Feature>();
  const rbacRoles = new Map<string, RbacRole>();
  const clients = new Map<string, Client>();
  const testClientId = 'ad1b49d5-92d1-47af-a09a-5a16efc6c061';
  const testRoleId = '7cdf38be-e07d-4ac2-89ce-c71f21f5178e';
  rbacRoles.set(testRoleId, {
    id: testRoleId, name: 'Test shop', createdAt: '2026-12-13T00:00:00.000Z', updatedAt: '2026-12-13T00:00:00.000Z',
    permissions: ['overview', 'customers', 'orders'].map((featureKey) => ({
      featureKey, read: true, create: true, edit: true, delete: true,
    })),
  });
  clients.set(testClientId, {
    id: testClientId, name: 'Test shop', labelName: 'Test shop', mobileNumber: '0000000000',
    email: 'shop@example.test', roleId: testRoleId, roleName: 'Test shop', accountId: 'test-shop-account',
    createdAt: '2026-12-13T00:00:00.000Z', updatedAt: '2026-12-13T00:00:00.000Z',
  });
  const customerRetries = retryStore(customers);
  const orderRetries = retryStore(orders);
  const sortOrders = (a: Order, b: Order) => a.fulfillmentDate.localeCompare(b.fulfillmentDate) || a.id.localeCompare(b.id);
  const stores: Stores = {
    auth: {
      async findByEmail(email) { return credentials.get(email); },
      async customerExists(id) { return customers.has(id); },
      async insertAccount(account) {
        if (credentials.has(account.email) ||
            (account.customerId && [...credentials.values()].some((other) => other.customerId === account.customerId))) return false;
        credentials.set(account.email, account);
        return true;
      },
      async createSession(tokenHash, accountId, expiresAt) { sessions.set(tokenHash, { accountId, expiresAt }); },
      async findSession(tokenHash, now) {
        const session = sessions.get(tokenHash);
        if (!session || session.expiresAt <= now) return undefined;
        const credential = [...credentials.values()].find((account) => account.id === session.accountId);
        if (!credential) return undefined;
        const { passwordHash: _secret, ...account } = credential;
        return account;
      },
      async deleteSession(tokenHash) { sessions.delete(tokenHash); },
      async updateRbacRole(accountId, rbacRoleId) {
        const match = [...credentials.values()].find((item) => item.id === accountId);
        if (match) match.rbacRoleId = rbacRoleId;
      },
      async updateCredentials(accountId, patch) {
        const match = [...credentials.values()].find((item) => item.id === accountId);
        if (!match) return true;
        if (patch.email !== undefined && patch.email !== match.email) {
          if (credentials.has(patch.email)) return false;
          credentials.delete(match.email);
          match.email = patch.email;
          credentials.set(match.email, match);
        }
        if (patch.passwordHash !== undefined) {
          match.passwordHash = patch.passwordHash;
        }
        return true;
      },
    },
    customerAuth: {
      async createSession(tokenHash, customerId, clientId, expiresAt) {
        customerSessions.set(tokenHash, { customerId, clientId, expiresAt });
      },
      async findSession(tokenHash) {
        return customerSessions.get(tokenHash) ?? null;
      },
      async deleteSession(tokenHash) {
        customerSessions.delete(tokenHash);
      },
      async deleteCustomerSessions(customerId) {
        for (const [k, v] of customerSessions.entries()) {
          if (v.customerId === customerId) customerSessions.delete(k);
        }
      },
    },
    customers: {
      async nextSrno(clientId) {
        const scoped = [...customers.values()].filter((item) => item.clientId === clientId);
        const maxSrno = scoped.reduce((max, item) => Math.max(max, typeof item.srno === 'number' ? item.srno : 0), 0);
        return Math.max(maxSrno, scoped.length) + 1;
      },
      async create(record, normalized, context, now) {
        const result = await createWithRetry(context, normalized, now, customerRetries.find, customerRetries.clearExpired, async (retry) => {
          const scoped = [...customers.values()].filter((item) => item.clientId === record.clientId);
          const phoneDigits = record.phone.replace(/\D/g, '');
          if (scoped.some((item) => item.phone.replace(/\D/g, '') === phoneDigits)) {
            throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
              { field: 'phone', message: 'A customer with this phone number already exists.' },
            ]);
          }
          const maxSrno = scoped.reduce((max, item) => Math.max(max, typeof item.srno === 'number' ? item.srno : 0), 0);
          const saved = { ...record, srno: Math.max(maxSrno, scoped.length) + 1, retry };
          customers.set(record.id, saved);
          return saved;
        });
        const { retry: _internal, ...customer } = result;
        return customer;
      },
      async find(id, clientId) {
        const entry = customers.get(id);
        if (!entry || (clientId && entry.clientId !== clientId)) return undefined;
        const { retry: _internal, expoPushToken: _pt, ...customer } = entry;
        return customer;
      },
      async findByPhone(clientId, phone) {
        const digits = phone.replace(/\D/g, '');
        if (!digits) return undefined;
        const tail = digits.length >= 10 ? digits.slice(-10) : '';
        const entry = [...customers.values()].find((item) => {
          if (item.clientId !== clientId) return false;
          const itemDigits = item.phone.replace(/\D/g, '');
          return itemDigits === digits || (Boolean(tail) && itemDigits.endsWith(tail));
        });
        if (!entry) return undefined;
        const { retry: _internal, expoPushToken: _pt, ...customer } = entry;
        return customer;
      },
      async setPushToken(id, clientId, token) {
        const entry = customers.get(id);
        if (entry && entry.clientId === clientId) {
          entry.expoPushToken = token;
        }
      },
      async getPushToken(id, clientId) {
        const entry = customers.get(id);
        if (!entry || entry.clientId !== clientId) return null;
        return entry.expoPushToken ?? null;
      },
      async list(options, clientId, verified) {
        const digits = /^[+0-9 ()-]+$/.test(options.q) ? options.q.replace(/\D/g, '') : '';
        const items = [...customers.values()].filter((item) => (!clientId || item.clientId === clientId)
          && (verified === undefined || Boolean(item.verified) === verified)
          && (item.name.toLowerCase().includes(options.q.toLowerCase()) || (digits && item.phone.replace(/\D/g, '').includes(digits)))
        )
          .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id))
          .map(({ retry: _internal, ...customer }) => customer);
        return pageResult(items.slice(options.offset, options.offset + options.pageSize), items.length, options);
      },
      async update(id, clientId, patch) {
        const entry = customers.get(id);
        if (!entry || entry.clientId !== clientId) return undefined;
        const phoneDigits = patch.phone.replace(/\D/g, '');
        const conflict = [...customers.values()].some((item) =>
          item.clientId === clientId && item.id !== id && item.phone.replace(/\D/g, '') === phoneDigits);
        if (conflict) {
          throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
            { field: 'phone', message: 'A customer with this phone number already exists.' },
          ]);
        }
        const updated = { ...entry, ...patch };
        customers.set(id, updated);
        const { retry: _internal, expoPushToken: _pt, ...customer } = updated;
        return customer;
      },
      async delete(id, clientId) {
        const entry = customers.get(id);
        if (!entry || entry.clientId !== clientId) return false;
        customers.delete(id);
        return true;
      },
      async count(clientId) { return [...customers.values()].filter((item) => !clientId || item.clientId === clientId).length; },
    },
    orders: {
      async create(record, normalized, context, now) {
        const result = await createWithRetry(context, normalized, now, orderRetries.find, orderRetries.clearExpired, async (retry) => {
          const scoped = [...orders.values()].filter((item) => item.clientId === record.clientId);
          const maxSrno = scoped.reduce((max, item) => Math.max(max, typeof item.srno === 'number' ? item.srno : 0), 0);
          const saved = { ...record, srno: Math.max(maxSrno, scoped.length) + 1, retry, orderNumber: 'TL-' + String(orders.size + 1).padStart(6, '0') };
          orders.set(record.id, saved);
          return saved;
        });
        const { retry: _internal, ...order } = result;
        return order;
      },
      async find(id, clientId) {
        const entry = orders.get(id);
        if (!entry || (clientId && entry.clientId !== clientId)) return undefined;
        const { retry: _internal, ...order } = entry;
        return order;
      },
      async list(options, status, customerId, clientId, taskFilter) {
        const q = options.q.toLowerCase();
        const matchesStatus = (itemStatus: string) => Array.isArray(status)
          ? status.includes(itemStatus as never)
          : !status || itemStatus === status;
        const matchesBucket = (item: Order) => {
          if (!taskFilter) return true;
          if (item.status === 'collected' || item.status === 'cancelled') return false;
          return taskFilter.bucket === 'upcoming'
            ? item.fulfillmentDate >= taskFilter.today
            : item.fulfillmentDate < taskFilter.today;
        };
        const items = [...orders.values()].filter((item) =>
          (!clientId || item.clientId === clientId) && matchesStatus(item.status) && matchesBucket(item)
          && (!customerId || item.customerId === customerId) &&
          (item.orderNumber.toLowerCase().includes(q) || (customerId === null && item.customerName.toLowerCase().includes(q))))
          .sort(sortOrders).map(({ retry: _internal, lastReadyReminderDate: _lrd, ...order }) => order);
        return pageResult(items.slice(options.offset, options.offset + options.pageSize), items.length, options);
      },
      async update(id, expectedPayment, patch, timestamp, clientId) {
        const order = orders.get(id);
        if (!order || (clientId && order.clientId !== clientId)) return false;
        if (expectedPayment && (order.paymentStatus !== expectedPayment.paymentStatus
          || order.totalAmount !== expectedPayment.totalAmount || order.paymentAmount !== expectedPayment.paymentAmount)) return false;
        Object.assign(order, patch, { updatedAt: timestamp });
        return true;
      },
      async summary(today, weekStart, weekEnd, clientId) {
        const open = [...orders.values()].filter((order) => order.status !== 'collected' && order.status !== 'cancelled' && (!clientId || order.clientId === clientId));
        return {
          openOrders: open.length,
          dueThisWeek: open.filter((order) => order.fulfillmentDate >= weekStart && order.fulfillmentDate <= weekEnd).length,
          overdueOrders: open.filter((order) => order.fulfillmentDate < today).length,
        };
      },
      async upcoming(today, clientId) {
        return [...orders.values()].filter((order) => order.status !== 'collected' && order.status !== 'cancelled' && order.fulfillmentDate >= today && (!clientId || order.clientId === clientId))
          .sort(sortOrders).slice(0, 10).map(({ retry: _internal, lastReadyReminderDate: _lrd, ...order }) => order);
      },
      async findReadyForReminder(todayDateKey) {
        return [...orders.values()]
          .filter((order) => order.status === 'ready' && order.lastReadyReminderDate !== todayDateKey)
          .map(({ retry: _internal, lastReadyReminderDate: _lrd, ...order }) => order);
      },
      async markReadyReminderSent(id, todayDateKey) {
        const order = orders.get(id);
        if (order) order.lastReadyReminderDate = todayDateKey;
      },
    },
    features: {
      async list() { return [...features.values()].sort((a, b) => a.tabOrder - b.tabOrder || a.name.localeCompare(b.name)); },
      async find(id) { return features.get(id); },
      async findByKey(key) { return [...features.values()].find((item) => item.key === key); },
      async create(feature) {
        if ([...features.values()].some((item) => item.key === feature.key)) return null;
        features.set(feature.id, feature);
        return feature;
      },
      async update(id, patch, timestamp) {
        const existing = features.get(id);
        if (!existing) return undefined;
        const next = { ...existing, ...patch, updatedAt: timestamp };
        features.set(id, next);
        return next;
      },
      async delete(id) { return features.delete(id); },
    },
    roles: {
      async list() { return [...rbacRoles.values()]; },
      async find(id) { return rbacRoles.get(id); },
      async create(role) {
        if ([...rbacRoles.values()].some((item) => item.name === role.name)) return null;
        rbacRoles.set(role.id, role);
        return role;
      },
      async update(id, patch, timestamp) {
        const existing = rbacRoles.get(id);
        if (!existing) return undefined;
        if (patch.name && [...rbacRoles.values()].some((item) => item.id !== id && item.name === patch.name)) return null;
        const updated = { ...existing, ...patch, updatedAt: timestamp };
        rbacRoles.set(id, updated);
        return updated;
      },
      async delete(id) { return rbacRoles.delete(id); },
    },
    clients: {
      async list(options) {
        const q = options.q.toLowerCase();
        const items = [...clients.values()].filter((item) =>
          !q || item.name.toLowerCase().includes(q) || item.labelName.toLowerCase().includes(q)
          || item.mobileNumber.toLowerCase().includes(q) || item.email.toLowerCase().includes(q));
        return pageResult(items.slice(options.offset, options.offset + options.pageSize), items.length, options);
      },
      async find(id) { return clients.get(id); },
      async findByAccountId(accountId) { return [...clients.values()].find((client) => client.accountId === accountId); },
      async findByRoleId(roleId) { return [...clients.values()].find((item) => item.roleId === roleId); },
      async create(client) {
        if ([...clients.values()].some((item) => item.email === client.email)) return null;
        clients.set(client.id, client);
        return client;
      },
      async update(id, patch, timestamp) {
        const existing = clients.get(id);
        if (!existing) return undefined;
        const updated = { ...existing, ...patch, updatedAt: timestamp };
        clients.set(id, updated);
        return updated;
      },
      async updateRoleNameForRole(roleId, roleName, timestamp) {
        for (const [id, client] of clients) {
          if (client.roleId === roleId) clients.set(id, { ...client, roleName, updatedAt: timestamp });
        }
      },
      async delete(id) { return clients.delete(id); },
    },
  };
  return { stores, sessions, customers };
}
