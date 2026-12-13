import { authHeaders, http, toAppError } from './http';
import type { Customer, CustomerOrderTab, CustomerSession, Order, Page } from './types';

export async function getCustomerProfile(token: string): Promise<{ customer: Customer; clientId: string; shopName: string }> {
  try {
    const response = await http.get<{ customer: Customer; clientId: string; shopName: string }>('/customer-auth/me', {
      headers: authHeaders(token),
    });
    return response.data;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function loginCustomer(clientId: string, phone: string, name?: string): Promise<CustomerSession> {
  try {
    const response = await http.post<CustomerSession>('/customer-auth/login', {
      clientId,
      phone,
      ...(name?.trim() ? { name: name.trim() } : {}),
    });
    return response.data;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function logoutCustomer(token: string): Promise<void> {
  try {
    await http.post('/customer-auth/logout', undefined, { headers: authHeaders(token) });
  } catch {
    // Ignore logout transport failures so local session is always cleared
  }
}

export async function registerPushToken(token: string, expoPushToken: string): Promise<void> {
  try {
    await http.post('/customer-auth/push-token', { expoPushToken }, { headers: authHeaders(token) });
  } catch (error) {
    throw toAppError(error);
  }
}

export async function listCustomerOrders(
  token: string,
  params: { tab: CustomerOrderTab; page: number; pageSize?: number },
): Promise<Page<Order>> {
  try {
    const response = await http.get<Page<Order>>('/customer-auth/orders', {
      params: { tab: params.tab, page: params.page, pageSize: params.pageSize ?? 15 },
      headers: authHeaders(token),
    });
    return response.data;
  } catch (error) {
    throw toAppError(error);
  }
}

export async function getCustomerOrder(token: string, id: string): Promise<Order> {
  try {
    const response = await http.get<Order>(`/customer-auth/orders/${id}`, {
      headers: authHeaders(token),
    });
    return response.data;
  } catch (error) {
    throw toAppError(error);
  }
}
