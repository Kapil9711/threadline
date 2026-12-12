export type Role = 'admin' | 'client';
export type Account = { id: string; email: string; role: Role; customerId: string | null };
export type Session = { token: string; tokenType: 'Bearer'; expiresAt: string; account: Account };

export type Pagination = { page: number; pageSize: number; totalItems: number; totalPages: number };
export type Page<T> = { items: T[]; pagination: Pagination };
export type ListParams = { page: number; pageSize: number; q?: string };

export type CustomerInput = { name: string; phone: string; address: string };
export type Customer = CustomerInput & { id: string; createdAt: string; updatedAt: string };

export const orderStatuses = ['received', 'in_progress', 'ready', 'collected'] as const;
export type OrderStatus = typeof orderStatuses[number];
export type OrderInput = { customerId: string; fulfillmentDate: string; notes?: string };
export type PublicOrder = { id: string; orderNumber: string; fulfillmentDate: string; status: OrderStatus; overdue: boolean };
export type AdminOrder = PublicOrder & { customerId: string; customerName: string; notes: string; createdAt: string; updatedAt: string };
export type Order = PublicOrder | AdminOrder;
export type OrderParams = ListParams & { status?: OrderStatus };

export type Overview = {
  timezone: string; today: string; weekStart: string; weekEnd: string;
  totalCustomers: number; openOrders: number; dueThisWeek: number; overdueOrders: number;
  upcomingOrders: AdminOrder[];
};
