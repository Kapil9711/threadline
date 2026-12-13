import { createStore } from 'zustand/vanilla';
import type { Customer, OrderStatus } from '../../api/types';

export function createOrderFilters() {
  return createStore<{
    query: string;
    status?: OrderStatus;
    customerId?: string;
    customerName?: string;
    page: number;
    search: (query: string) => void;
    filter: (status?: OrderStatus) => void;
    filterCustomer: (customer?: { id: string; name: string }) => void;
    turnPage: (page: number) => void;
    reset: () => void;
  }>((set) => ({
    query: '',
    page: 1,
    search: (query) => set({ query: query.trim(), page: 1 }),
    filter: (status) => set({ status, page: 1 }),
    filterCustomer: (customer) => set({ customerId: customer?.id, customerName: customer?.name, page: 1 }),
    turnPage: (page) => set({ page: Math.max(1, page) }),
    reset: () => set({ query: '', status: undefined, customerId: undefined, customerName: undefined, page: 1 }),
  }));
}
export const orderFilters = createOrderFilters();

export const orderCustomerSelection = createStore<{ customer?: Customer }>(() => ({}));

export type TaskTab = 'upcoming' | 'overdue';
export const taskTabStore = createStore<{
  tab: TaskTab;
  setTab: (tab: TaskTab) => void;
}>((set) => ({
  tab: 'upcoming',
  setTab: (tab) => set({ tab }),
}));
