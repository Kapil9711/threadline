import type { FilterQuery } from 'mongoose';
import { createWithRetry, escapeSearch, isDuplicateKey, type CreateContext } from '../../database/idempotency.js';
import type { Models, OrderRecord } from '../../database/models.js';
import { pageResult, type pageOptions } from '../../http/pagination.js';
import type { Order, OrderInput, OrderStatus } from './orders.schema.js';

type NewOrder = Omit<Order, 'orderNumber'>;
const sort = { fulfillmentDate: 1, id: 1 } as const;

function publicOrder({ id, orderNumber, customerId, customerName, fulfillmentDate, notes, status, createdAt, updatedAt }: Order): Order {
  return { id, orderNumber, customerId, customerName, fulfillmentDate, notes, status, createdAt, updatedAt };
}

export class OrdersRepository {
  constructor(private readonly model: Models['orders'], private readonly counters: Models['counters']) {}

  async create(order: NewOrder, normalized: OrderInput, context: CreateContext, now: Date) {
    const record = await createWithRetry<OrderRecord>(context, normalized, now,
      (filter) => this.model.findOne(filter).select('+retry').lean().exec(),
      (filter, date) => this.model.updateOne({ ...filter, 'retry.expiresAt': { $lte: date } }, { $unset: { retry: 1 } }).exec(),
      async (retry) => {
        const orderNumber = 'TL-' + String(await this.nextOrderNumber()).padStart(6, '0');
        return await this.model.create({ ...order, orderNumber, ...(retry ? { retry } : {}) });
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

  async find(id: string) {
    const row = await this.model.findOne({ id }).lean().exec();
    return row ? publicOrder(row) : undefined;
  }

  async list(options: ReturnType<typeof pageOptions>, status: OrderStatus | undefined, customerId: string | null) {
    const filter: FilterQuery<OrderRecord> = {};
    if (customerId !== null) filter.customerId = customerId;
    if (status) filter.status = status;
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

  async updateStatus(id: string, previous: OrderStatus, status: OrderStatus, timestamp: string) {
    const result = await this.model.updateOne({ id, status: previous },
      { $set: { status, updatedAt: timestamp } }, { runValidators: true }).exec();
    return result.modifiedCount === 1;
  }

  async summary(today: string, weekStart: string, weekEnd: string) {
    const [row] = await this.model.aggregate<{ openOrders: number; dueThisWeek: number; overdueOrders: number }>([{ $match: { status: { $ne: 'collected' } } }, {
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

  async upcoming(today: string) {
    const items = await this.model.find({ status: { $ne: 'collected' }, fulfillmentDate: { $gte: today } })
      .sort(sort).limit(10).lean().exec();
    return items.map(publicOrder);
  }
}
