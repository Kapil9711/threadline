import { createStore } from 'zustand/vanilla';
import type { Customer, OrderStatus } from '../../api/types';

export function createOrderFilters() {
  return createStore<{
    query: string;
    status?: OrderStatus;
    page: number;
    search: (query: string) => void;
    filter: (status?: OrderStatus) => void;
    turnPage: (page: number) => void;
    reset: () => void;
  }>((set) => ({
    query: '',
    page: 1,
    search: (query) => set({ query: query.trim(), page: 1 }),
    filter: (status) => set({ status, page: 1 }),
    turnPage: (page) => set({ page: Math.max(1, page) }),
    reset: () => set({ query: '', status: undefined, page: 1 }),
  }));
}
export const orderFilters = createOrderFilters();

export const orderCustomerSelection = createStore<{ customer?: Customer }>(() => ({}));
