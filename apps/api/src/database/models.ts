import { Schema, type Connection } from 'mongoose';
import type { Account } from '../features/auth/auth.schema.js';
import type { Customer } from '../features/customers/customers.schema.js';
import { statuses, type Order } from '../features/orders/orders.schema.js';

export interface RetryMetadata {
  actorId: string;
  key: string;
  inputHash: string;
  expiresAt: Date;
}

export type CustomerRecord = Customer & { phoneDigits: string; nameSort: string; retry?: RetryMetadata };
export type OrderRecord = Order & { retry?: RetryMetadata };
export type AccountRecord = Account & { passwordHash: string };
type SessionRecord = { tokenHash: string; accountId: string; expiresAt: Date };
type CounterRecord = { _id: string; value: number };

const schemaOptions = { id: false, versionKey: false, bufferCommands: false } as const;
const requiredString = { type: String, required: true } as const;
const uniqueId = { ...requiredString, unique: true };
const retrySchema = new Schema<RetryMetadata>({
  actorId: requiredString, key: requiredString, inputHash: requiredString, expiresAt: { type: Date, required: true },
}, { _id: false, id: false });
const retryField = { type: retrySchema, select: false };
const retryIndex = { 'retry.actorId': 1, 'retry.key': 1 } as const;
const retryIndexOptions = { unique: true, partialFilterExpression: { 'retry.key': { $type: 'string' } } };

const customerSchema = new Schema<CustomerRecord>({
  id: uniqueId, name: { ...requiredString, maxlength: 120 }, phone: { ...requiredString, maxlength: 32 },
  phoneDigits: requiredString, address: { ...requiredString, maxlength: 500 }, nameSort: requiredString,
  createdAt: requiredString, updatedAt: requiredString, retry: retryField,
}, schemaOptions);
customerSchema.index({ nameSort: 1, id: 1 });
customerSchema.index(retryIndex, retryIndexOptions);

const orderSchema = new Schema<OrderRecord>({
  id: uniqueId, orderNumber: uniqueId, customerId: requiredString, customerName: requiredString,
  fulfillmentDate: requiredString, notes: { type: String, default: '', maxlength: 2000 },
  status: { ...requiredString, enum: statuses }, createdAt: requiredString, updatedAt: requiredString, retry: retryField,
}, schemaOptions);
orderSchema.index({ fulfillmentDate: 1, id: 1 });
orderSchema.index({ status: 1, fulfillmentDate: 1, id: 1 });
orderSchema.index({ customerId: 1, fulfillmentDate: 1, id: 1 });
orderSchema.index(retryIndex, retryIndexOptions);

const accountSchema = new Schema<AccountRecord>({
  id: uniqueId, email: { ...requiredString, unique: true }, role: { ...requiredString, enum: ['admin', 'client'] },
  customerId: { type: String, default: null }, passwordHash: { ...requiredString, select: false },
}, schemaOptions);
accountSchema.index({ customerId: 1 }, { unique: true, partialFilterExpression: { customerId: { $type: 'string' } } });

const sessionSchema = new Schema<SessionRecord>({
  tokenHash: uniqueId, accountId: requiredString, expiresAt: { type: Date, required: true },
}, schemaOptions);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const counterSchema = new Schema<CounterRecord>({
  _id: requiredString, value: { type: Number, required: true, min: 1 },
}, schemaOptions);

export function createModels(connection: Connection) {
  return {
    customers: connection.model('Customer', customerSchema, 'customers'),
    orders: connection.model('Order', orderSchema, 'orders'),
    accounts: connection.model('Account', accountSchema, 'accounts'),
    sessions: connection.model('Session', sessionSchema, 'sessions'),
    counters: connection.model('Counter', counterSchema, 'counters'),
  };
}

export type Models = ReturnType<typeof createModels>;
