import { createStore } from 'zustand/vanilla';

export function createCustomerFilters() {
  return createStore<{
    query: string;
    page: number;
    search: (query: string) => void;
    turnPage: (page: number) => void;
    reset: () => void;
  }>((set) => ({
    query: '',
    page: 1,
    search: (query) => set({ query: query.trim(), page: 1 }),
    turnPage: (page) => set({ page: Math.max(1, page) }),
    reset: () => set({ query: '', page: 1 }),
  }));
}
export const customerFilters = createCustomerFilters();
