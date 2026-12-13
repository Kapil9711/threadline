import { randomUUID } from 'node:crypto';
import type { CreateContext } from '../../database/idempotency.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import type { CustomersRepository } from './customers.repository.js';
import type { CustomerInput, CustomerQuery } from './customers.schema.js';

export class CustomersService {
  constructor(
    private readonly repository: Pick<CustomersRepository, 'create' | 'find' | 'findByPhone' | 'list' | 'nextSrno' | 'update' | 'delete'>,
    private readonly clock: () => Date,
  ) {}

  create(input: CustomerInput, context: CreateContext, clientId: string) {
    const value = {
      name: input.name.trim(),
      phone: input.phone,
      address: (input.address ?? '').trim(),
      verified: Boolean(input.verified),
    };
    const fields = [];
    if (!value.name) fields.push({ field: 'name', message: 'Name is required.' });
    if (!/^\d{7,15}$/.test(value.phone.replace(/\D/g, ''))) {
      fields.push({ field: 'phone', message: 'Use 7 to 15 phone digits.' });
    }
    if (fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Check the request fields.', fields);
    const now = this.clock();
    const timestamp = now.toISOString();
    const normalized = { ...value, clientId };
    return this.repository.create({ id: randomUUID(), ...value, clientId, createdAt: timestamp, updatedAt: timestamp }, normalized, context, now);
  }

  nextSrno(clientId: string) {
    return this.repository.nextSrno(clientId);
  }

  async get(id: string, clientId?: string) {
    const record = await this.repository.find(id, clientId);
    if (!record) throw notFound('Customer not found.');
    return record;
  }

  async update(id: string, input: CustomerInput, clientId: string) {
    const value = {
      name: input.name.trim(),
      phone: input.phone,
      address: (input.address ?? '').trim(),
      ...(input.verified !== undefined ? { verified: input.verified } : {}),
    };
    const fields = [];
    if (!value.name) fields.push({ field: 'name', message: 'Name is required.' });
    if (!/^\d{7,15}$/.test(value.phone.replace(/\D/g, ''))) {
      fields.push({ field: 'phone', message: 'Use 7 to 15 phone digits.' });
    }
    if (fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Check the request fields.', fields);
    const updated = await this.repository.update(id, clientId, { ...value, updatedAt: this.clock().toISOString() });
    if (!updated) throw notFound('Customer not found.');
    return updated;
  }

  async delete(id: string, clientId: string) {
    const removed = await this.repository.delete(id, clientId);
    if (!removed) throw notFound('Customer not found.');
  }

  list(query: CustomerQuery, clientId?: string) {
    const verified = query.verified === undefined ? undefined : query.verified === 'true';
    return this.repository.list(pageOptions(query), clientId, verified);
  }
}
