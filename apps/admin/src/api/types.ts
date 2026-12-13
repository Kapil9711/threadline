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
  active: boolean;
  showInBottomTab: boolean;
  tabOrder: number;
  createdAt: string;
  updatedAt: string;
};
export type FeatureInput = {
  name: string;
  key?: string;
  active?: boolean;
  showInBottomTab?: boolean;
  tabOrder?: number;
};
export type FeatureUpdateInput = {
  name?: string;
  active?: boolean;
  showInBottomTab?: boolean;
  tabOrder?: number;
};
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
export type ClientUpdateInput = {
  name?: string;
  mobileNumber?: string;
  labelName?: string;
  email?: string;
  password?: string;
  roleId?: string;
};

export type Pagination = { page: number; pageSize: number; totalItems: number; totalPages: number };
export type Page<T> = { items: T[]; pagination: Pagination };
export type ListParams = { page: number; pageSize: number; q?: string };
export type CustomerListParams = ListParams & { verified?: boolean };

export type CustomerInput = { name: string; phone: string; address?: string; verified?: boolean };
export type Customer = { id: string; clientId: string; srno?: number; name: string; phone: string; address: string; verified?: boolean; createdAt: string; updatedAt: string };

export const orderStatuses = ['received', 'in_progress', 'ready', 'collected', 'cancelled'] as const;
export type OrderStatus = typeof orderStatuses[number];
export const paymentStatuses = ['unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = typeof paymentStatuses[number];
export const paymentModeSuggestions = ['Cash', 'UPI', 'Card', 'Bank transfer'] as const;
type AmountInput = { totalAmount?: number; paymentAmount?: number };
export type OrderInput = {
  customerId: string;
  fulfillmentDate: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
  thumbnailImage?: string;
} & AmountInput;
export type OrderUpdateInput = {
  status?: OrderStatus;
  fulfillmentDate?: string;
  notes?: string;
  paymentStatus?: PaymentStatus;
  paymentMode?: string;
  thumbnailImage?: string;
} & AmountInput;
export type PublicOrder = {
  id: string;
  srno?: number;
  orderNumber: string;
  fulfillmentDate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMode: string;
  totalAmount: number | null;
  paymentAmount: number | null;
  thumbnailImage?: string;
  overdue: boolean;
  createdAt: string;
};
export type AdminOrder = PublicOrder & { clientId: string; customerId: string; customerName: string; notes: string; updatedAt: string };
export type Order = PublicOrder | AdminOrder;
export type OrderTaskBucket = 'upcoming' | 'overdue';
export type OrderParams = ListParams & { status?: OrderStatus; customerId?: string; bucket?: OrderTaskBucket };

export type Overview = {
  timezone: string; today: string; weekStart: string; weekEnd: string;
  totalCustomers: number; openOrders: number; dueThisWeek: number; overdueOrders: number;
  upcomingOrders: AdminOrder[];
};
