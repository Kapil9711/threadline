import { randomUUID } from 'node:crypto';
import type { CreateContext } from '../../database/idempotency.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions, type PageQuery } from '../../http/pagination.js';
import type { CustomersRepository } from './customers.repository.js';
import type { CustomerInput } from './customers.schema.js';

export class CustomersService {
  constructor(
    private readonly repository: Pick<CustomersRepository, 'create' | 'find' | 'list'>,
    private readonly clock: () => Date,
  ) {}

  create(input: CustomerInput, context: CreateContext) {
    const value = { name: input.name.trim(), phone: input.phone, address: input.address.trim() };
    const fields = [];
    if (!value.name) fields.push({ field: 'name', message: 'Name is required.' });
    if (!value.address) fields.push({ field: 'address', message: 'Address is required.' });
    if (!/^\d{7,15}$/.test(value.phone.replace(/\D/g, ''))) {
      fields.push({ field: 'phone', message: 'Use 7 to 15 phone digits.' });
    }
    if (fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Check the request fields.', fields);
    const now = this.clock();
    const timestamp = now.toISOString();
    return this.repository.create({ id: randomUUID(), ...value, createdAt: timestamp, updatedAt: timestamp }, value, context, now);
  }

  async get(id: string) {
    const record = await this.repository.find(id);
    if (!record) throw notFound('Customer not found.');
    return record;
  }

  list(query: PageQuery) {
    return this.repository.list(pageOptions(query));
  }
}
