import type { PageQuery } from '../../http/pagination.js';
import { object, pageProperties, uuid } from '../../http/validation.js';

export const statuses = ['received', 'in_progress', 'ready', 'collected'] as const;
export type OrderStatus = typeof statuses[number];
export type OrderInput = { customerId: string; fulfillmentDate: string; notes?: string };
export type OrderQuery = PageQuery & { status?: OrderStatus };

export type Order = {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  fulfillmentDate: string;
  notes: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
};

export const statusProperty = { type: 'string', enum: [...statuses] };
export const dateProperty = { type: 'string', format: 'date' };

export const orderBody = object({
  customerId: uuid,
  fulfillmentDate: dateProperty,
  notes: { type: 'string', maxLength: 2000 },
}, ['customerId', 'fulfillmentDate']);
export const orderQuery = object({ ...pageProperties, status: statusProperty }, []);
export const statusBody = object({ status: statusProperty });
