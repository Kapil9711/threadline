import { createWithRetry } from '../src/database/idempotency.js';
import type { RetryMetadata } from '../src/database/models.js';
import type { Stores } from '../src/database/stores.js';
import type { Credential } from '../src/features/auth/auth.schema.js';
import type { Customer } from '../src/features/customers/customers.schema.js';
import type { Order } from '../src/features/orders/orders.schema.js';
import { pageResult } from '../src/http/pagination.js';

type MemoryRecord<T> = T & { retry?: RetryMetadata };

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
  const customers = new Map<string, MemoryRecord<Customer>>();
  const orders = new Map<string, MemoryRecord<Order>>();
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
    },
    customers: {
      async create(record, normalized, context, now) {
        const result = await createWithRetry(context, normalized, now, customerRetries.find, customerRetries.clearExpired, async (retry) => {
          const saved = { ...record, retry };
          customers.set(record.id, saved);
          return saved;
        });
        const { retry: _internal, ...customer } = result;
        return customer;
      },
      async find(id) {
        const entry = customers.get(id);
        if (!entry) return undefined;
        const { retry: _internal, ...customer } = entry;
        return customer;
      },
      async list(options) {
        const digits = /^[+0-9 ()-]+$/.test(options.q) ? options.q.replace(/\D/g, '') : '';
        const items = [...customers.values()].filter((item) =>
          item.name.toLowerCase().includes(options.q.toLowerCase()) || (digits && item.phone.replace(/\D/g, '').includes(digits)))
          .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id))
          .map(({ retry: _internal, ...customer }) => customer);
        return pageResult(items.slice(options.offset, options.offset + options.pageSize), items.length, options);
      },
      async count() { return customers.size; },
    },
    orders: {
      async create(record, normalized, context, now) {
        const result = await createWithRetry(context, normalized, now, orderRetries.find, orderRetries.clearExpired, async (retry) => {
          const saved = { ...record, retry, orderNumber: 'TL-' + String(orders.size + 1).padStart(6, '0') };
          orders.set(record.id, saved);
          return saved;
        });
        const { retry: _internal, ...order } = result;
        return order;
      },
      async find(id) {
        const entry = orders.get(id);
        if (!entry) return undefined;
        const { retry: _internal, ...order } = entry;
        return order;
      },
      async list(options, status, customerId) {
        const q = options.q.toLowerCase();
        const items = [...orders.values()].filter((item) =>
          (!status || item.status === status) && (!customerId || item.customerId === customerId) &&
          (item.orderNumber.toLowerCase().includes(q) || (customerId === null && item.customerName.toLowerCase().includes(q))))
          .sort(sortOrders).map(({ retry: _internal, ...order }) => order);
        return pageResult(items.slice(options.offset, options.offset + options.pageSize), items.length, options);
      },
      async updateStatus(id, previous, status, timestamp) {
        const order = orders.get(id);
        if (!order || order.status !== previous) return false;
        order.status = status;
        order.updatedAt = timestamp;
        return true;
      },
      async summary(today, weekStart, weekEnd) {
        const open = [...orders.values()].filter((order) => order.status !== 'collected');
        return {
          openOrders: open.length,
          dueThisWeek: open.filter((order) => order.fulfillmentDate >= weekStart && order.fulfillmentDate <= weekEnd).length,
          overdueOrders: open.filter((order) => order.fulfillmentDate < today).length,
        };
      },
      async upcoming(today) {
        return [...orders.values()].filter((order) => order.status !== 'collected' && order.fulfillmentDate >= today)
          .sort(sortOrders).slice(0, 10).map(({ retry: _internal, ...order }) => order);
      },
    },
  };
  return { stores, sessions, customers };
}
