import { randomUUID } from 'node:crypto';
import type { CreateContext } from '../../database/idempotency.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import type { Account } from '../auth/auth.schema.js';
import type { CustomersRepository } from '../customers/customers.repository.js';
import { shopDay } from '../../calendar.js';
import type { OrdersRepository } from './orders.repository.js';
import { statuses, type Order, type OrderInput, type OrderQuery, type OrderStatus } from './orders.schema.js';

export function isOverdue(order: Pick<Order, 'status' | 'fulfillmentDate'>, today: string) {
  return order.status !== 'collected' && order.fulfillmentDate < today;
}

export function canAdvance(previous: OrderStatus, next: OrderStatus) {
  return previous === next || statuses.indexOf(next) === statuses.indexOf(previous) + 1;
}

export function adminOrder(order: Order, today: string) {
  return { ...order, overdue: isOverdue(order, today) };
}

function visibleOrder(order: Order, account: Account, today: string) {
  if (account.role === 'admin') return adminOrder(order, today);
  return {
    id: order.id, orderNumber: order.orderNumber, fulfillmentDate: order.fulfillmentDate,
    status: order.status, overdue: isOverdue(order, today),
  };
}

export class OrdersService {
  constructor(
    private readonly repository: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'updateStatus'>,
    private readonly customers: Pick<CustomersRepository, 'find'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
  ) {}

  async create(input: OrderInput, context: CreateContext) {
    const normalized = { customerId: input.customerId, fulfillmentDate: input.fulfillmentDate, notes: input.notes?.trim() ?? '' };
    const customer = await this.customers.find(normalized.customerId);
    if (!customer) throw notFound('Customer not found.');
    const now = this.clock();
    const timestamp = now.toISOString();
    const order = await this.repository.create({
      ...normalized, customerName: customer.name, id: randomUUID(), status: 'received', createdAt: timestamp, updatedAt: timestamp,
    }, normalized, context, now);
    return adminOrder(order, shopDay(now, this.timezone));
  }

  async get(id: string, account: Account) {
    const order = await this.findOrThrow(id);
    if (account.role === 'client' && order.customerId !== account.customerId) throw notFound('Order not found.');
    return visibleOrder(order, account, shopDay(this.clock(), this.timezone));
  }

  async list(query: OrderQuery, account: Account) {
    if (account.role === 'client' && !account.customerId) throw notFound('Customer not found.');
    const page = await this.repository.list(pageOptions(query), query.status, account.role === 'client' ? account.customerId : null);
    const today = shopDay(this.clock(), this.timezone);
    return { ...page, items: page.items.map((order) => visibleOrder(order, account, today)) };
  }

  async update(id: string, status: OrderStatus) {
    const order = await this.findOrThrow(id);
    const now = this.clock();
    const today = shopDay(now, this.timezone);
    if (!canAdvance(order.status, status)) {
      throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'Move the order to the next status in the workflow.');
    }
    if (order.status === status) return adminOrder(order, today);
    if (!(await this.repository.updateStatus(id, order.status, status, now.toISOString()))) {
      throw new ApiError(409, 'ORDER_CHANGED', 'Reload the order and try again.');
    }
    return adminOrder(await this.findOrThrow(id), today);
  }

  private async findOrThrow(id: string) {
    const order = await this.repository.find(id);
    if (!order) throw notFound('Order not found.');
    return order;
  }
}
