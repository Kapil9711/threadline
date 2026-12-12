import type { FilterQuery } from 'mongoose';
import { createWithRetry, escapeSearch, type CreateContext } from '../../database/idempotency.js';
import type { CustomerRecord, Models } from '../../database/models.js';
import { pageResult, type pageOptions } from '../../http/pagination.js';
import type { Customer, CustomerInput } from './customers.schema.js';

function publicCustomer({ id, name, phone, address, createdAt, updatedAt }: Customer): Customer {
  return { id, name, phone, address, createdAt, updatedAt };
}

export class CustomersRepository {
  constructor(private readonly model: Models['customers']) {}

  async create(record: Customer, normalized: CustomerInput, context: CreateContext, now: Date) {
    const saved = await createWithRetry<CustomerRecord>(context, normalized, now,
      (filter) => this.model.findOne(filter).select('+retry').lean().exec(),
      (filter, date) => this.model.updateOne({ ...filter, 'retry.expiresAt': { $lte: date } }, { $unset: { retry: 1 } }).exec(),
      async (retry) => this.model.create({ ...record, phoneDigits: record.phone.replace(/\D/g, ''),
        nameSort: record.name.toLowerCase(), ...(retry ? { retry } : {}),
      }),
    );
    return publicCustomer(saved);
  }

  async find(id: string) {
    const record = await this.model.findOne({ id }).lean().exec();
    return record ? publicCustomer(record) : undefined;
  }

  async list(options: ReturnType<typeof pageOptions>) {
    const digits = /^[+0-9 ()-]+$/.test(options.q) ? options.q.replace(/\D/g, '') : '';
    const matches: FilterQuery<CustomerRecord>[] = [{ nameSort: new RegExp(escapeSearch(options.q.toLowerCase())) }];
    if (digits) matches.push({ phoneDigits: new RegExp(digits) });
    const filter = options.q ? { $or: matches } : {};
    const [items, count] = await Promise.all([
      this.model.find(filter).sort({ nameSort: 1, id: 1 }).skip(options.offset).limit(options.pageSize).lean().exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return pageResult(items.map(publicCustomer), count, options);
  }

  count() {
    return this.model.countDocuments().exec();
  }
}
