import type { PageQuery } from '../../http/pagination.js';
import { object, pageProperties, uuid } from '../../http/validation.js';

export const statuses = ['received', 'in_progress', 'ready', 'collected', 'cancelled'] as const;
export type OrderStatus = typeof statuses[number];
export const paymentStatuses = ['unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = typeof paymentStatuses[number];
export const maximumAmount = 999_999_999_999;

export type OrderAmounts = {
  totalAmount: number | null;
  paymentAmount: number | null;
};
type AmountInput = Partial<{ totalAmount: number; paymentAmount: number }>;

export type OrderInput = {
  customerId: string;
  fulfillmentDate: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
  thumbnailImage?: string;
} & AmountInput;
export type OrderUpdateInput = {
  status?: OrderStatus;
  fulfillmentDate?: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
  thumbnailImage?: string;
} & AmountInput;
export const taskBuckets = ['upcoming', 'overdue'] as const;
export type OrderTaskBucket = typeof taskBuckets[number];
export type OrderQuery = PageQuery & { status?: OrderStatus; customerId?: string; bucket?: OrderTaskBucket };

export type Order = {
  id: string;
  clientId: string;
  srno: number;
  orderNumber: string;
  customerId: string;
  customerName: string;
  fulfillmentDate: string;
  notes: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMode: string;
  thumbnailImage: string;
  createdAt: string;
  updatedAt: string;
} & OrderAmounts;

export const statusProperty = { type: 'string', enum: [...statuses] };
export const taskBucketProperty = {
  type: 'string',
  enum: [...taskBuckets],
  description: 'Filter open orders by fulfillment bucket: upcoming (due today or later) or overdue (past due).',
};
export const paymentStatusProperty = { type: 'string', enum: [...paymentStatuses] };
export const paymentModeProperty = { type: 'string', maxLength: 60 };
export const totalAmountProperty = {
  type: 'integer', minimum: 1, maximum: maximumAmount, description: 'Order total in paise (100 paise = ₹1).',
};
export const paymentAmountProperty = {
  type: 'integer', minimum: 0, maximum: maximumAmount, description: 'Cumulative amount received in paise.',
};
export const dateProperty = { type: 'string', format: 'date' };
export const thumbnailImageProperty = {
  type: 'string',
  maxLength: 160000,
  pattern: '^(|data:image\\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$',
  description: 'Compressed thumbnail data URI stored directly on the order.',
};

export const orderBody = object({
  customerId: uuid,
  fulfillmentDate: dateProperty,
  notes: { type: 'string', maxLength: 2000 },
  paymentStatus: paymentStatusProperty,
  paymentMode: paymentModeProperty,
  totalAmount: totalAmountProperty,
  paymentAmount: paymentAmountProperty,
  thumbnailImage: thumbnailImageProperty,
}, ['customerId', 'fulfillmentDate']);
export const orderQuery = object({ ...pageProperties, status: statusProperty, customerId: uuid, bucket: taskBucketProperty }, []);
export const orderUpdateBody = {
  ...object({
    status: statusProperty,
    fulfillmentDate: dateProperty,
    notes: { type: 'string', maxLength: 2000 },
    paymentStatus: paymentStatusProperty,
    paymentMode: paymentModeProperty,
    totalAmount: totalAmountProperty,
    paymentAmount: paymentAmountProperty,
    thumbnailImage: thumbnailImageProperty,
  }, []),
  minProperties: 1,
};
