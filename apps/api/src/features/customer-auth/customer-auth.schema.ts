import { object, pageProperties, uuid, type Schema } from '../../http/validation.js';
import { statuses, type OrderStatus } from '../orders/orders.schema.js';

export const customerOrderTabs = ['active', 'history'] as const;
export type CustomerOrderTab = (typeof customerOrderTabs)[number];

export interface CustomerLoginInput {
  clientId: string;
  phone: string;
  name?: string;
}

export interface PushTokenInput {
  expoPushToken: string;
}

export interface CustomerOrderQueryInput {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: OrderStatus;
  tab?: CustomerOrderTab;
}

export const customerLoginBody = object({
  clientId: uuid,
  phone: { type: 'string', minLength: 4, maxLength: 32 },
  name: { type: 'string', maxLength: 120 },
}, ['clientId', 'phone']);

export const pushTokenBody = object({
  expoPushToken: { type: 'string', minLength: 10, maxLength: 256 },
});

export const customerOrderQuery = {
  ...object({
    ...pageProperties,
    status: { type: 'string', enum: statuses } satisfies Schema,
    tab: { type: 'string', enum: customerOrderTabs } satisfies Schema,
  }, []),
};
