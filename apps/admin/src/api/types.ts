export type Role = 'admin' | 'client';
export type PermissionAction = 'read' | 'create' | 'edit' | 'delete';
export type RolePermission = { featureKey: string; read: boolean; create: boolean; edit: boolean; delete: boolean };
export type Account = {
  id: string;
  email: string;
  role: Role;
  customerId: string | null;
  rbacRoleId?: string | null;
  rbacRoleName?: string | null;
  clientId?: string | null;
  permissions?: RolePermission[];
};
export type Session = { token: string; tokenType: 'Bearer'; expiresAt: string; account: Account };

export type Feature = {
  id: string;
  key: string;
  name: string;
  actions: PermissionAction[];
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
};
export type FeatureInput = { name: string; key?: string };
export type RbacRole = { id: string; name: string; permissions: RolePermission[]; createdAt: string; updatedAt: string };
export type RbacRoleInput = { name: string; permissions: RolePermission[] };
export type Client = {
  id: string;
  name: string;
  mobileNumber: string;
  labelName: string;
  email: string;
  roleId: string;
  roleName: string;
  accountId: string;
  createdAt: string;
  updatedAt: string;
};
export type ClientInput = {
  name: string;
  mobileNumber: string;
  labelName: string;
  email: string;
  password: string;
  roleId: string;
};

export type Pagination = { page: number; pageSize: number; totalItems: number; totalPages: number };
export type Page<T> = { items: T[]; pagination: Pagination };
export type ListParams = { page: number; pageSize: number; q?: string };

export type CustomerInput = { name: string; phone: string; address?: string };
export type Customer = { id: string; clientId: string; srno?: number; name: string; phone: string; address: string; createdAt: string; updatedAt: string };

export const orderStatuses = ['received', 'in_progress', 'ready', 'collected'] as const;
export type OrderStatus = typeof orderStatuses[number];
export const paymentStatuses = ['unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = typeof paymentStatuses[number];
export const paymentModeSuggestions = ['Cash', 'UPI', 'Card', 'Bank transfer'] as const;
export type OrderInput = {
  customerId: string;
  fulfillmentDate: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
};
export type OrderUpdateInput = {
  status?: OrderStatus;
  fulfillmentDate?: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
};
export type PublicOrder = {
  id: string;
  clientId: string;
  srno?: number;
  orderNumber: string;
  fulfillmentDate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMode: string;
  overdue: boolean;
  createdAt: string;
};
export type AdminOrder = PublicOrder & { customerId: string; customerName: string; notes: string; updatedAt: string };
export type Order = PublicOrder | AdminOrder;
export type OrderParams = ListParams & { status?: OrderStatus; customerId?: string };

export type Overview = {
  timezone: string; today: string; weekStart: string; weekEnd: string;
  totalCustomers: number; openOrders: number; dueThisWeek: number; overdueOrders: number;
  upcomingOrders: AdminOrder[];
};
