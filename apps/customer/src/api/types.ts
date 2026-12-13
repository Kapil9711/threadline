export const orderStatuses = ['received', 'in_progress', 'ready', 'collected', 'cancelled'] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const paymentStatuses = ['unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export type CustomerOrderTab = 'active' | 'history';

export type Customer = {
  id: string;
  clientId: string;
  srno?: number;
  name: string;
  phone: string;
  address: string;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Order = {
  id: string;
  clientId: string;
  srno?: number;
  orderNumber: string;
  customerId: string;
  customerName: string;
  fulfillmentDate: string;
  notes: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMode: string;
  totalAmount: number | null;
  paymentAmount: number | null;
  thumbnailImage?: string;
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Pagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type Page<T> = {
  items: T[];
  pagination: Pagination;
};

export type CustomerSession = {
  token: string;
  expiresAt: string;
  customer: Customer;
  shopName: string;
};

export type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
  };
};
