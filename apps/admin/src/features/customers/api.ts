import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { Customer, CustomerInput, ListParams, Page } from '../../api/types';

export async function listCustomers(token: string, params: ListParams, signal: AbortSignal) {
  const { data } = await api.get<Page<Customer>>('/customers', { params, signal, headers: authHeaders(token) });
  return data;
}

export async function getNextCustomerSrno(token: string, signal: AbortSignal) {
  const { data } = await api.get<{ nextSrno: number }>('/customers/next-srno', { signal, headers: authHeaders(token) });
  return data.nextSrno;
}

export async function createCustomer(token: string, input: CustomerInput, key: string) {
  const { data } = await api.post<Customer>('/customers', input, {
    headers: { ...authHeaders(token), 'Idempotency-Key': key },
  });
  return data;
}

export async function updateCustomer(token: string, id: string, input: CustomerInput) {
  const { data } = await api.patch<Customer>(`/customers/${id}`, input, {
    headers: authHeaders(token),
  });
  return data;
}

export async function deleteCustomer(token: string, id: string) {
  await api.delete(`/customers/${id}`, {
    headers: authHeaders(token),
  });
}
