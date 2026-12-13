import type { FilterQuery } from 'mongoose';
import { createWithRetry, escapeSearch, isDuplicateKey, type CreateContext } from '../../database/idempotency.js';
import type { Models, OrderRecord } from '../../database/models.js';
import { pageResult, type pageOptions } from '../../http/pagination.js';
import type { Order, OrderInput, OrderStatus, OrderTaskBucket, OrderUpdateInput } from './orders.schema.js';

type NewOrder = Omit<Order, 'orderNumber' | 'srno'>;
const sort = { fulfillmentDate: 1, id: 1 } as const;

function publicOrder({
  id, clientId, srno, orderNumber, customerId, customerName, fulfillmentDate, notes, status, paymentStatus, paymentMode,
  totalAmount, paymentAmount, thumbnailImage, createdAt, updatedAt,
}: Order): Order {
  return {
    id, clientId, srno, orderNumber, customerId, customerName, fulfillmentDate, notes, status,
    paymentStatus: paymentStatus ?? 'unpaid', paymentMode: paymentMode ?? '',
    totalAmount: totalAmount ?? null, paymentAmount: paymentAmount ?? null,
    thumbnailImage: thumbnailImage ?? '', createdAt, updatedAt,
  };
}

export class OrdersRepository {
  constructor(private readonly model: Models['orders'], private readonly counters: Models['counters']) {}

  async nextSrno(clientId: string) {
    const [latest, count] = await Promise.all([
      this.model.findOne({ clientId, srno: { $type: 'number' } }).sort({ srno: -1 }).select('srno').lean().exec(),
      this.model.countDocuments({ clientId }).exec(),
    ]);
    return Math.max(latest?.srno ?? 0, count) + 1;
  }

  async create(order: NewOrder, normalized: OrderInput & { clientId: string }, context: CreateContext, now: Date) {
    const record = await createWithRetry<OrderRecord>(context, normalized, now,
      (filter) => this.model.findOne(filter).select('+retry').lean().exec(),
      (filter, date) => this.model.updateOne({ ...filter, 'retry.expiresAt': { $lte: date } }, { $unset: { retry: 1 } }).exec(),
      async (retry) => {
        const orderNumber = 'TL-' + String(await this.nextOrderNumber()).padStart(6, '0');
        for (let attempt = 0; attempt < 3; attempt++) {
          const srno = await this.nextSrno(order.clientId);
          try {
            return await this.model.create({ ...order, srno, orderNumber, ...(retry ? { retry } : {}) });
          } catch (error) {
            const keyPattern = error && typeof error === 'object' && 'code' in error && error.code === 11000
              && 'keyPattern' in error && error.keyPattern && typeof error.keyPattern === 'object'
              ? error.keyPattern as Record<string, unknown>
              : null;
            if (!keyPattern || !('srno' in keyPattern) || attempt === 2) throw error;
          }
        }
        throw new Error('Failed to allocate order serial number.');
      },
    );
    return publicOrder(record);
  }

  private async nextOrderNumber() {
    const increment = (upsert: boolean) => this.counters.findOneAndUpdate({ _id: 'order-number' },
      { $inc: { value: 1 } }, { upsert, new: true }).lean().exec();
    const counter = await increment(true).catch((error: unknown) => {
      if (!isDuplicateKey(error)) throw error;
      return increment(false);
    });
    if (!counter) throw new Error('Could not allocate an order number.');
    return counter.value;
  }

  async find(id: string, clientId?: string) {
    const row = await this.model.findOne({ id, ...(clientId ? { clientId } : {}) }).lean().exec();
    return row ? publicOrder(row) : undefined;
  }

  async list(
    options: ReturnType<typeof pageOptions>,
    status: OrderStatus | readonly OrderStatus[] | undefined,
    customerId: string | null,
    clientId?: string,
    taskFilter?: { bucket: OrderTaskBucket; today: string },
  ) {
    const filter: FilterQuery<OrderRecord> = {};
    if (clientId) filter.clientId = clientId;
    if (customerId !== null) filter.customerId = customerId;
    if (Array.isArray(status)) filter.status = { $in: [...status] };
    else if (status) filter.status = status as OrderStatus;
    if (taskFilter) {
      const openStatuses = { $nin: ['collected', 'cancelled'] as const };
      const dateRange = taskFilter.bucket === 'upcoming' ? { $gte: taskFilter.today } : { $lt: taskFilter.today };
      if (filter.status) {
        const existingStatus = filter.status;
        delete filter.status;
        filter.$and = [{ status: existingStatus }, { status: openStatuses }, { fulfillmentDate: dateRange }];
      } else {
        filter.status = openStatuses;
        filter.fulfillmentDate = dateRange;
      }
    }
    if (options.q) {
      const pattern = new RegExp(escapeSearch(options.q), 'i');
      filter.$or = [{ orderNumber: pattern }];
      if (customerId === null) filter.$or.push({ customerName: pattern });
    }
    const [items, count] = await Promise.all([
      this.model.find(filter).sort(sort).skip(options.offset).limit(options.pageSize).lean().exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return pageResult(items.map(publicOrder), count, options);
  }

  async update(id: string, expectedPayment: Pick<Order, 'paymentStatus' | 'totalAmount' | 'paymentAmount'> | undefined,
    patch: OrderUpdateInput, timestamp: string, clientId?: string) {
    const filter: FilterQuery<OrderRecord> = {
      id, ...(clientId ? { clientId } : {}), ...expectedPayment,
    };
    if (expectedPayment?.paymentStatus === 'unpaid') {
      delete filter.paymentStatus;
      filter.$or = [{ paymentStatus: 'unpaid' }, { paymentStatus: null }];
    }
    const result = await this.model.updateOne(filter,
      { $set: { ...patch, updatedAt: timestamp } }, { runValidators: true }).exec();
    return result.matchedCount === 1;
  }

  async summary(today: string, weekStart: string, weekEnd: string, clientId?: string) {
    const [row] = await this.model.aggregate<{ openOrders: number; dueThisWeek: number; overdueOrders: number }>([{ $match: {
      status: { $nin: ['collected', 'cancelled'] }, ...(clientId ? { clientId } : {}),
    } }, {
      $group: {
        _id: null,
        openOrders: { $sum: 1 },
        dueThisWeek: { $sum: { $cond: [{ $and: [
          { $gte: ['$fulfillmentDate', weekStart] }, { $lte: ['$fulfillmentDate', weekEnd] },
        ] }, 1, 0] } },
        overdueOrders: { $sum: { $cond: [{ $lt: ['$fulfillmentDate', today] }, 1, 0] } },
      },
    }]).exec();
    return { openOrders: row?.openOrders ?? 0, dueThisWeek: row?.dueThisWeek ?? 0, overdueOrders: row?.overdueOrders ?? 0 };
  }

  async upcoming(today: string, clientId?: string) {
    const items = await this.model.find({
      status: { $nin: ['collected', 'cancelled'] }, fulfillmentDate: { $gte: today }, ...(clientId ? { clientId } : {}),
    })
      .sort(sort).limit(10).lean().exec();
    return items.map(publicOrder);
  }

  async findReadyForReminder(todayDateKey: string) {
    const items = await this.model.find({
      status: 'ready',
      lastReadyReminderDate: { $ne: todayDateKey },
    }).lean().exec();
    return items.map(publicOrder);
  }

  async markReadyReminderSent(id: string, todayDateKey: string) {
    await this.model.updateOne({ id }, { $set: { lastReadyReminderDate: todayDateKey } }).exec();
  }
}
