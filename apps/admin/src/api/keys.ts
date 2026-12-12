import type { ListParams, OrderParams } from './types';

export const sessionKey = (revision: number) => ['session', revision] as const;
export const overviewKey = (revision: number) => [...sessionKey(revision), 'overview'] as const;
export const customerKeys = {
  all: (revision: number) => [...sessionKey(revision), 'customers'] as const,
  list: (revision: number, params: ListParams) => [...customerKeys.all(revision), 'list', params] as const,
};
export const orderKeys = {
  all: (revision: number) => [...sessionKey(revision), 'orders'] as const,
  list: (revision: number, params: OrderParams) => [...orderKeys.all(revision), 'list', params] as const,
  detail: (revision: number, id: string) => [...orderKeys.all(revision), 'detail', id] as const,
};
