import type { CustomerListParams, ListParams, OrderParams } from './types';

export const sessionKey = (revision: number) => ['session', revision] as const;
export const overviewKeys = {
  all: (revision: number) => [...sessionKey(revision), 'overview'] as const,
};
export const overviewKey = (revision: number, clientId?: string) => [...overviewKeys.all(revision), clientId ?? 'unselected'] as const;
export const customerKeys = {
  all: (revision: number) => [...sessionKey(revision), 'customers'] as const,
  scope: (revision: number, clientId?: string) => [...customerKeys.all(revision), clientId ?? 'unselected'] as const,
  list: (revision: number, params: CustomerListParams, clientId?: string) => [...customerKeys.scope(revision, clientId), 'list', params] as const,
  nextSrno: (revision: number, clientId?: string) => [...customerKeys.scope(revision, clientId), 'next-srno'] as const,
};
export const orderKeys = {
  all: (revision: number) => [...sessionKey(revision), 'orders'] as const,
  scope: (revision: number, clientId?: string) => [...orderKeys.all(revision), clientId ?? 'unselected'] as const,
  list: (revision: number, params: OrderParams, clientId?: string) => [...orderKeys.scope(revision, clientId), 'list', params] as const,
  detail: (revision: number, id: string, clientId?: string) => [...orderKeys.scope(revision, clientId), 'detail', id] as const,
};
export const featureKeys = {
  all: (revision: number) => [...sessionKey(revision), 'features'] as const,
};
export const roleKeys = {
  all: (revision: number) => [...sessionKey(revision), 'roles'] as const,
};
export const clientKeys = {
  all: (revision: number) => [...sessionKey(revision), 'clients'] as const,
  list: (revision: number, params: ListParams) => [...clientKeys.all(revision), 'list', params] as const,
};
