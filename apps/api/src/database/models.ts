import { Schema, type Connection } from 'mongoose';
import {
  permissionActions,
  type Client,
  type Feature,
  type RbacRole,
  type RolePermission,
} from '../features/access/access.schema.js';
import type { Account } from '../features/auth/auth.schema.js';
import type { Customer } from '../features/customers/customers.schema.js';
import { maximumAmount, paymentStatuses, statuses, type Order } from '../features/orders/orders.schema.js';

export interface RetryMetadata {
  actorId: string;
  key: string;
  inputHash: string;
  expiresAt: Date;
}

export type CustomerRecord = Customer & { phoneDigits: string; nameSort: string; expoPushToken?: string | null; retry?: RetryMetadata };
export type OrderRecord = Order & { lastReadyReminderDate?: string | null; retry?: RetryMetadata };
export type AccountRecord = Account & { passwordHash: string };
type SessionRecord = { tokenHash: string; accountId: string; expiresAt: Date };
type CustomerSessionRecord = { tokenHash: string; customerId: string; clientId: string; expiresAt: Date };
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
  id: uniqueId, clientId: requiredString, srno: { type: Number, min: 1 },
  name: { ...requiredString, maxlength: 120 }, phone: { ...requiredString, maxlength: 32 },
  phoneDigits: requiredString, address: { ...String, type: String, default: '', maxlength: 500 }, nameSort: requiredString,
  verified: { type: Boolean, default: false },
  expoPushToken: { type: String, default: null },
  createdAt: requiredString, updatedAt: requiredString, retry: retryField,
}, schemaOptions);
customerSchema.index({ nameSort: 1, id: 1 });
customerSchema.index({ clientId: 1, srno: 1 }, { unique: true, partialFilterExpression: { srno: { $type: 'number' } } });
customerSchema.index({ clientId: 1, phoneDigits: 1 });
customerSchema.index(retryIndex, retryIndexOptions);

const orderSchema = new Schema<OrderRecord>({
  id: uniqueId, clientId: requiredString, srno: { type: Number, min: 1 }, orderNumber: uniqueId, customerId: requiredString, customerName: requiredString,
  fulfillmentDate: requiredString, notes: { type: String, default: '', maxlength: 2000 },
  status: { ...requiredString, enum: statuses },
  paymentStatus: { type: String, enum: paymentStatuses, default: 'unpaid', required: true },
  paymentMode: { type: String, default: '', maxlength: 60 },
  totalAmount: { type: Number, default: null, min: 1, max: maximumAmount,
    validate: (value: number | null) => value === null || Number.isSafeInteger(value) },
  paymentAmount: { type: Number, default: null, min: 0, max: maximumAmount,
    validate: (value: number | null) => value === null || Number.isSafeInteger(value) },
  lastReadyReminderDate: { type: String, default: null },
  thumbnailImage: { type: String, default: '', maxlength: 160000 },
  createdAt: requiredString, updatedAt: requiredString, retry: retryField,
}, schemaOptions);
orderSchema.index({ clientId: 1, fulfillmentDate: 1, id: 1 });
orderSchema.index({ clientId: 1, status: 1, fulfillmentDate: 1, id: 1 });
orderSchema.index({ clientId: 1, customerId: 1, fulfillmentDate: 1, id: 1 });
orderSchema.index({ clientId: 1, srno: 1 }, { unique: true, partialFilterExpression: { srno: { $type: 'number' } } });
orderSchema.index(retryIndex, retryIndexOptions);

const accountSchema = new Schema<AccountRecord>({
  id: uniqueId, email: { ...requiredString, unique: true }, role: { ...requiredString, enum: ['admin', 'client'] },
  customerId: { type: String, default: null }, rbacRoleId: { type: String, default: null },
  passwordHash: { ...requiredString, select: false },
}, schemaOptions);
accountSchema.index({ customerId: 1 }, { unique: true, partialFilterExpression: { customerId: { $type: 'string' } } });

const featureSchema = new Schema<Feature>({
  id: uniqueId, key: uniqueId, name: { ...requiredString, maxlength: 60 },
  actions: [{ type: String, enum: permissionActions, required: true }],
  active: { type: Boolean, default: true },
  showInBottomTab: { type: Boolean, default: false },
  tabOrder: { type: Number, default: 0 },
  createdAt: requiredString, updatedAt: requiredString,
}, schemaOptions);

const rolePermissionSchema = new Schema<RolePermission>({
  featureKey: requiredString,
  read: { type: Boolean, default: false },
  create: { type: Boolean, default: false },
  edit: { type: Boolean, default: false },
  delete: { type: Boolean, default: false },
}, { _id: false, id: false });

const rbacRoleSchema = new Schema<RbacRole>({
  id: uniqueId, name: { ...requiredString, unique: true, maxlength: 60 },
  permissions: { type: [rolePermissionSchema], default: [] },
  createdAt: requiredString, updatedAt: requiredString,
}, schemaOptions);

const clientSchema = new Schema<Client>({
  id: uniqueId, name: { ...requiredString, maxlength: 120 },
  mobileNumber: { ...requiredString, maxlength: 32 }, labelName: { ...requiredString, maxlength: 80 },
  email: { ...requiredString, unique: true }, roleId: requiredString, roleName: requiredString,
  accountId: uniqueId, createdAt: requiredString, updatedAt: requiredString,
}, schemaOptions);
clientSchema.index({ name: 1, id: 1 });

const sessionSchema = new Schema<SessionRecord>({
  tokenHash: uniqueId, accountId: requiredString, expiresAt: { type: Date, required: true },
}, schemaOptions);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const customerSessionSchema = new Schema<CustomerSessionRecord>({
  tokenHash: uniqueId, customerId: requiredString, clientId: requiredString, expiresAt: { type: Date, required: true },
}, schemaOptions);
customerSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const counterSchema = new Schema<CounterRecord>({
  _id: requiredString, value: { type: Number, required: true, min: 1 },
}, schemaOptions);

export function createModels(connection: Connection) {
  return {
    customers: connection.model('Customer', customerSchema, 'customers'),
    orders: connection.model('Order', orderSchema, 'orders'),
    accounts: connection.model('Account', accountSchema, 'accounts'),
    sessions: connection.model('Session', sessionSchema, 'sessions'),
    customerSessions: connection.model('CustomerSession', customerSessionSchema, 'customer_sessions'),
    counters: connection.model('Counter', counterSchema, 'counters'),
    features: connection.model('Feature', featureSchema, 'features'),
    rbacRoles: connection.model('RbacRole', rbacRoleSchema, 'rbac_roles'),
    clients: connection.model('Client', clientSchema, 'clients'),
  };
}

export type Models = ReturnType<typeof createModels>;
