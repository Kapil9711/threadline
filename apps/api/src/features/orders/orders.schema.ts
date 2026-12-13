import type { PageQuery } from '../../http/pagination.js';
import { object, pageProperties, uuid } from '../../http/validation.js';

export const statuses = ['received', 'in_progress', 'ready', 'collected'] as const;
export type OrderStatus = typeof statuses[number];
export const paymentStatuses = ['unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = typeof paymentStatuses[number];
export type OrderInput = {
  customerId: string;
  fulfillmentDate: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
};
export type OrderUpdateInput = {
  status?: OrderStatus;
  fulfillmentDate?: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
};
export type OrderQuery = PageQuery & { status?: OrderStatus; customerId?: string };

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
  createdAt: string;
  updatedAt: string;
};

export const statusProperty = { type: 'string', enum: [...statuses] };
export const paymentStatusProperty = { type: 'string', enum: [...paymentStatuses] };
export const paymentModeProperty = { type: 'string', maxLength: 60 };
export const dateProperty = { type: 'string', format: 'date' };

export const orderBody = object({
  customerId: uuid,
  fulfillmentDate: dateProperty,
  notes: { type: 'string', maxLength: 2000 },
  paymentStatus: paymentStatusProperty,
  paymentMode: paymentModeProperty,
}, ['customerId', 'fulfillmentDate']);
export const orderQuery = object({ ...pageProperties, status: statusProperty, customerId: uuid }, []);
export const orderUpdateBody = {
  ...object({
    status: statusProperty,
    fulfillmentDate: dateProperty,
    notes: { type: 'string', maxLength: 2000 },
    paymentStatus: paymentStatusProperty,
    paymentMode: paymentModeProperty,
  }, []),
  minProperties: 1,
};
