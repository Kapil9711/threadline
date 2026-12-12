import { AuthRepository } from '../features/auth/auth.repository.js';
import { CustomersRepository } from '../features/customers/customers.repository.js';
import { OrdersRepository } from '../features/orders/orders.repository.js';
import type { Models } from './models.js';

export type Stores = {
  auth: Pick<AuthRepository, 'findByEmail' | 'customerExists' | 'insertAccount' | 'createSession' | 'findSession' | 'deleteSession'>;
  customers: Pick<CustomersRepository, 'create' | 'find' | 'list' | 'count'>;
  orders: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'updateStatus' | 'summary' | 'upcoming'>;
};

export function createStores(models: Models): Stores {
  return {
    auth: new AuthRepository(models),
    customers: new CustomersRepository(models.customers),
    orders: new OrdersRepository(models.orders, models.counters),
  };
}
