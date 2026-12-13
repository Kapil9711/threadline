import { randomUUID } from 'node:crypto';
import type { CreateContext } from '../../database/idempotency.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import type { Account } from '../auth/auth.schema.js';
import type { CustomersRepository } from '../customers/customers.repository.js';
import { shopDay } from '../../calendar.js';
import type { OrdersRepository } from './orders.repository.js';
import { statuses, type Order, type OrderInput, type OrderQuery, type OrderStatus, type OrderUpdateInput, type PaymentStatus } from './orders.schema.js';
import type { PushNotificationService } from '../notifications/push.service.js';

export function isOverdue(order: Pick<Order, 'status' | 'fulfillmentDate'>, today: string) {
  return order.status !== 'collected' && order.status !== 'cancelled' && order.fulfillmentDate < today;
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
    totalAmount: order.totalAmount, paymentAmount: order.paymentAmount,
    overdue: isOverdue(order, today), createdAt: order.createdAt,
  };
}

function resolvePaymentAmount(status: PaymentStatus, totalAmount: number | null, paymentAmount: number | null) {
  function invalid(field: 'totalAmount' | 'paymentAmount', message: string): never {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Check the order amounts.', [{ field, message }]);
  }

  // Older callers and orders can still omit both amounts.
  if (totalAmount === null && paymentAmount === null) return null;
  if (totalAmount === null) invalid('totalAmount', 'Enter the order total before recording a payment.');
  if (status === 'unpaid') {
    if (paymentAmount) invalid('paymentAmount', 'An unpaid order must have a payment amount of zero.');
    return 0;
  }
  if (status === 'partial' && (paymentAmount === null || paymentAmount <= 0 || paymentAmount >= totalAmount)) {
    invalid('paymentAmount', 'Enter an amount greater than zero and below the order total.');
  }
  if (status === 'paid' && paymentAmount !== totalAmount) {
    invalid('paymentAmount', 'Enter the full order total for a paid order.');
  }
  return paymentAmount;
}

export class OrdersService {
  constructor(
    private readonly repository: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'update'>,
    private readonly customers: Pick<CustomersRepository, 'find'>,
    private readonly clock: () => Date,
    private readonly timezone: string,
    private readonly push?: Pick<PushNotificationService, 'notifyOrderStatusChanged'>,
  ) {}

  async create(input: OrderInput, context: CreateContext, clientId: string) {
    const paymentStatus = input.paymentStatus ?? 'unpaid';
    const totalAmount = input.totalAmount ?? null;
    const paymentAmount = resolvePaymentAmount(paymentStatus, totalAmount, input.paymentAmount ?? null);
    const normalized = {
      customerId: input.customerId,
      clientId,
      fulfillmentDate: input.fulfillmentDate,
      notes: input.notes?.trim() ?? '',
      paymentStatus,
      paymentMode: input.paymentMode?.trim() ?? '',
      thumbnailImage: input.thumbnailImage ?? '',
      ...(totalAmount === null ? {} : { totalAmount }),
      ...(paymentAmount === null ? {} : { paymentAmount }),
    };
    const customer = await this.customers.find(normalized.customerId, clientId);
    if (!customer) throw notFound('Customer not found.');
    const now = this.clock();
    const timestamp = now.toISOString();
    const order = await this.repository.create({
      ...normalized, totalAmount, paymentAmount, customerName: customer.name, id: randomUUID(), status: 'received',
      createdAt: timestamp, updatedAt: timestamp,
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
    const today = shopDay(this.clock(), this.timezone);
    const taskFilter = query.bucket ? { bucket: query.bucket, today } : undefined;
    const page = await this.repository.list(pageOptions(query), query.status, scopedCustomerId, clientId, taskFilter);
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
    if (input.thumbnailImage !== undefined && input.thumbnailImage !== order.thumbnailImage) {
      patch.thumbnailImage = input.thumbnailImage;
    }
    const changesPayment = input.paymentStatus !== undefined || input.totalAmount !== undefined || input.paymentAmount !== undefined;
    if (changesPayment) {
      const paymentStatus = input.paymentStatus ?? order.paymentStatus;
      const totalAmount = input.totalAmount ?? order.totalAmount;
      const previousAmount = input.paymentStatus === 'unpaid' ? null : order.paymentAmount;
      const paymentAmount = resolvePaymentAmount(paymentStatus, totalAmount, input.paymentAmount ?? previousAmount);
      if (paymentStatus !== order.paymentStatus) patch.paymentStatus = paymentStatus;
      if (totalAmount !== null && totalAmount !== order.totalAmount) patch.totalAmount = totalAmount;
      if (paymentAmount !== null && paymentAmount !== order.paymentAmount) patch.paymentAmount = paymentAmount;
    }
    if (input.paymentMode !== undefined) {
      const mode = input.paymentMode.trim();
      if (mode !== order.paymentMode) patch.paymentMode = mode;
    }
    if (Object.keys(patch).length === 0) return adminOrder(order, today);
    const expectedPayment = changesPayment ? {
      paymentStatus: order.paymentStatus, totalAmount: order.totalAmount, paymentAmount: order.paymentAmount,
    } : undefined;
    if (!(await this.repository.update(id, expectedPayment, patch, now.toISOString(), clientId))) {
      throw new ApiError(409, 'ORDER_CHANGED', 'Reload the order and try again.');
    }
    const updatedOrder = await this.findOrThrow(id, clientId);
    if (patch.status !== undefined) {
      await this.push?.notifyOrderStatusChanged(updatedOrder);
    }
    return adminOrder(updatedOrder, today);
  }

  private async findOrThrow(id: string, clientId?: string) {
    const order = await this.repository.find(id, clientId);
    if (!order) throw notFound('Order not found.');
    return order;
  }
}
