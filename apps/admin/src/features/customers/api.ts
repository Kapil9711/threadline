import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { Customer, CustomerInput, ListParams, Page } from '../../api/types';

export async function listCustomers(token: string, params: ListParams, signal: AbortSignal) {
  const { data } = await api.get<Page<Customer>>('/customers', { params, signal, headers: authHeaders(token) });
  return data;
}

export async function createCustomer(token: string, input: CustomerInput, key: string) {
  const { data } = await api.post<Customer>('/customers', input, {
    headers: { ...authHeaders(token), 'Idempotency-Key': key },
  });
  return data;
}
