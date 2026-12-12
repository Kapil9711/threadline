import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { AdminOrder, Order, OrderInput, OrderParams, OrderStatus, Page } from '../../api/types';

export async function listOrders(token: string, params: OrderParams, signal: AbortSignal) {
  const { data } = await api.get<Page<Order>>('/orders', { params, signal, headers: authHeaders(token) });
  return data;
}

export async function getOrder(token: string, id: string, signal: AbortSignal) {
  const { data } = await api.get<Order>(`/orders/${encodeURIComponent(id)}`, { signal, headers: authHeaders(token) });
  return data;
}

export async function createOrder(token: string, input: OrderInput, key: string) {
  const { data } = await api.post<AdminOrder>('/orders', input, {
    headers: { ...authHeaders(token), 'Idempotency-Key': key },
  });
  return data;
}

export async function updateOrderStatus(token: string, id: string, status: OrderStatus) {
  const { data } = await api.patch<AdminOrder>(`/orders/${encodeURIComponent(id)}`, { status }, { headers: authHeaders(token) });
  return data;
}
