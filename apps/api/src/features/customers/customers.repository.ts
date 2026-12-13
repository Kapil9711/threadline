import type { FilterQuery } from 'mongoose';
import { createWithRetry, escapeSearch, type CreateContext } from '../../database/idempotency.js';
import type { CustomerRecord, Models } from '../../database/models.js';
import { ApiError } from '../../http/errors.js';
import { pageResult, type pageOptions } from '../../http/pagination.js';
import type { Customer, CustomerInput } from './customers.schema.js';

function publicCustomer({ id, clientId, srno, name, phone, address, verified, createdAt, updatedAt }: Customer): Customer {
  return { id, clientId, srno, name, phone, address: address ?? '', verified: Boolean(verified), createdAt, updatedAt };
}

export class CustomersRepository {
  constructor(private readonly model: Models['customers']) {}

  async nextSrno(clientId: string) {
    const [latest, count] = await Promise.all([
      this.model.findOne({ clientId, srno: { $type: 'number' } }).sort({ srno: -1 }).select('srno').lean().exec(),
      this.model.countDocuments({ clientId }).exec(),
    ]);
    return Math.max(latest?.srno ?? 0, count) + 1;
  }

  async create(record: Omit<Customer, 'srno'>, normalized: CustomerInput & { clientId: string }, context: CreateContext, now: Date) {
    const saved = await createWithRetry<CustomerRecord>(context, normalized, now,
      (filter) => this.model.findOne(filter).select('+retry').lean().exec(),
      (filter, date) => this.model.updateOne({ ...filter, 'retry.expiresAt': { $lte: date } }, { $unset: { retry: 1 } }).exec(),
      async (retry) => {
        const phoneDigits = record.phone.replace(/\D/g, '');
        const existingPhone = await this.model.findOne({ clientId: record.clientId, phoneDigits }).select('id').lean().exec();
        if (existingPhone) {
          throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
            { field: 'phone', message: 'A customer with this phone number already exists.' },
          ]);
        }
        for (let attempt = 0; attempt < 3; attempt++) {
          const srno = await this.nextSrno(record.clientId);
          try {
            return await this.model.create({
              ...record,
              srno,
              phoneDigits,
              nameSort: record.name.toLowerCase(),
              ...(retry ? { retry } : {}),
            });
          } catch (error) {
            const keyPattern = error && typeof error === 'object' && 'code' in error && error.code === 11000
              && 'keyPattern' in error && error.keyPattern && typeof error.keyPattern === 'object'
              ? error.keyPattern as Record<string, unknown>
              : null;
            if (keyPattern && 'phoneDigits' in keyPattern) {
              throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
                { field: 'phone', message: 'A customer with this phone number already exists.' },
              ]);
            }
            if (!keyPattern || !('srno' in keyPattern) || attempt === 2) throw error;
          }
        }
        throw new Error('Failed to allocate customer serial number.');
      },
    );
    return publicCustomer(saved);
  }

  async find(id: string, clientId?: string) {
    const record = await this.model.findOne({ id, ...(clientId ? { clientId } : {}) }).lean().exec();
    return record ? publicCustomer(record) : undefined;
  }

  async findByPhone(clientId: string, phone: string) {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return undefined;
    let record = await this.model.findOne({ clientId, phoneDigits: digits }).lean().exec();
    if (!record && digits.length >= 10) {
      record = await this.model.findOne({ clientId, phoneDigits: new RegExp(`${digits.slice(-10)}$`) }).lean().exec();
    }
    return record ? publicCustomer(record) : undefined;
  }

  async setPushToken(id: string, clientId: string, expoPushToken: string | null) {
    await this.model.updateOne({ id, clientId }, { $set: { expoPushToken } }).exec();
  }

  async getPushToken(id: string, clientId: string) {
    const record = await this.model.findOne({ id, clientId }).select('expoPushToken').lean().exec();
    return record?.expoPushToken ?? null;
  }

  async list(options: ReturnType<typeof pageOptions>, clientId?: string, verified?: boolean) {
    const digits = /^[+0-9 ()-]+$/.test(options.q) ? options.q.replace(/\D/g, '') : '';
    const matches: FilterQuery<CustomerRecord>[] = [{ nameSort: new RegExp(escapeSearch(options.q.toLowerCase())) }];
    if (digits) matches.push({ phoneDigits: new RegExp(digits) });
    const filter: FilterQuery<CustomerRecord> = {
      ...(clientId ? { clientId } : {}),
      ...(verified !== undefined ? { verified: verified ? true : { $ne: true } } : {}),
      ...(options.q ? { $or: matches } : {}),
    };
    const [items, count] = await Promise.all([
      this.model.find(filter).sort({ nameSort: 1, id: 1 }).skip(options.offset).limit(options.pageSize).lean().exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return pageResult(items.map(publicCustomer), count, options);
  }

  async update(id: string, clientId: string, patch: { name: string; phone: string; address: string; verified?: boolean; updatedAt: string }) {
    const phoneDigits = patch.phone.replace(/\D/g, '');
    const conflict = await this.model.findOne({ clientId, phoneDigits, id: { $ne: id } }).select('id').lean().exec();
    if (conflict) {
      throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
        { field: 'phone', message: 'A customer with this phone number already exists.' },
      ]);
    }
    try {
      const updated = await this.model.findOneAndUpdate(
        { id, clientId },
        { $set: { ...patch, phoneDigits, nameSort: patch.name.toLowerCase() } },
        { new: true },
      ).lean().exec();
      return updated ? publicCustomer(updated) : undefined;
    } catch (error) {
      const keyPattern = error && typeof error === 'object' && 'code' in error && error.code === 11000
        && 'keyPattern' in error && error.keyPattern && typeof error.keyPattern === 'object'
        ? error.keyPattern as Record<string, unknown>
        : null;
      if (keyPattern && 'phoneDigits' in keyPattern) {
        throw new ApiError(409, 'CUSTOMER_PHONE_EXISTS', 'A customer with this phone number already exists.', [
          { field: 'phone', message: 'A customer with this phone number already exists.' },
        ]);
      }
      throw error;
    }
  }

  async delete(id: string, clientId: string) {
    const result = await this.model.deleteOne({ id, clientId }).exec();
    return result.deletedCount > 0;
  }

  count(clientId?: string) {
    return this.model.countDocuments(clientId ? { clientId } : {}).exec();
  }
}
