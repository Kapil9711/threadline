import { randomUUID } from 'node:crypto';
import type { CreateContext } from '../../database/idempotency.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import type { Account } from '../auth/auth.schema.js';
import type { CustomersRepository } from '../customers/customers.repository.js';
import { shopDay } from '../../calendar.js';
import type { OrdersRepository } from './orders.repository.js';
import { statuses, type Order, type OrderInput, type OrderQuery, type OrderStatus, type OrderUpdateInput } from './orders.schema.js';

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
  if (account.role === 'admin' || account.rbacRoleId) return adminOrder(order, today);
  return {
    id: order.id, srno: order.srno, orderNumber: order.orderNumber, fulfillmentDate: order.fulfillmentDate,
    status: order.status, paymentStatus: order.paymentStatus, paymentMode: order.paymentMode,
    overdue: isOverdue(order, today), createdAt: order.createdAt,
  };
}

export class OrdersService {
  constructor(
    private readonly repository: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'update'>,
    private readonly customers: Pick<CustomersRepository, 'find'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
  ) {}

  async create(input: OrderInput, context: CreateContext, clientId: string) {
    const normalized = {
      customerId: input.customerId,
      clientId,
      fulfillmentDate: input.fulfillmentDate,
      notes: input.notes?.trim() ?? '',
      paymentStatus: input.paymentStatus ?? 'unpaid',
      paymentMode: input.paymentMode?.trim() ?? '',
    };
    const customer = await this.customers.find(normalized.customerId, clientId);
    if (!customer) throw notFound('Customer not found.');
    const now = this.clock();
    const timestamp = now.toISOString();
    const order = await this.repository.create({
      ...normalized, customerName: customer.name, id: randomUUID(), status: 'received', createdAt: timestamp, updatedAt: timestamp,
    }, normalized, context, now);
    return adminOrder(order, shopDay(now, this.timezone));
  }

  async get(id: string, account: Account, clientId?: string) {
    const order = await this.findOrThrow(id, clientId);
    if (account.role === 'client' && !account.rbacRoleId && order.customerId !== account.customerId) throw notFound('Order not found.');
    return visibleOrder(order, account, shopDay(this.clock(), this.timezone));
  }

  async list(query: OrderQuery, account: Account, clientId?: string) {
    const customerOnly = account.role === 'client' && !account.rbacRoleId;
    if (customerOnly && !account.customerId) throw notFound('Customer not found.');
    const scopedCustomerId = customerOnly ? account.customerId : (query.customerId ?? null);
    const page = await this.repository.list(pageOptions(query), query.status, scopedCustomerId, clientId);
    const today = shopDay(this.clock(), this.timezone);
    return { ...page, items: page.items.map((order) => visibleOrder(order, account, today)) };
  }

  async update(id: string, input: OrderUpdateInput, clientId?: string) {
    const order = await this.findOrThrow(id, clientId);
    const now = this.clock();
    const today = shopDay(now, this.timezone);
    const patch: OrderUpdateInput = {};
    if (input.status !== undefined && input.status !== order.status) patch.status = input.status;
    if (input.fulfillmentDate !== undefined && input.fulfillmentDate !== order.fulfillmentDate) {
      patch.fulfillmentDate = input.fulfillmentDate;
    }
    if (input.notes !== undefined) {
      const nextNotes = input.notes.trim();
      if (nextNotes !== order.notes) patch.notes = nextNotes;
    }
    if (input.paymentStatus !== undefined && input.paymentStatus !== order.paymentStatus) patch.paymentStatus = input.paymentStatus;
    if (input.paymentMode !== undefined) {
      const mode = input.paymentMode.trim();
      if (mode !== order.paymentMode) patch.paymentMode = mode;
    }
    if (Object.keys(patch).length === 0) return adminOrder(order, today);
    if (!(await this.repository.update(id, undefined, patch, now.toISOString(), clientId))) {
      throw new ApiError(409, 'ORDER_CHANGED', 'Reload the order and try again.');
    }
    return adminOrder(await this.findOrThrow(id, clientId), today);
  }

  private async findOrThrow(id: string, clientId?: string) {
    const order = await this.repository.find(id, clientId);
    if (!order) throw notFound('Order not found.');
    return order;
  }
}
