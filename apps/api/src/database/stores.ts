import { ClientsRepository, FeaturesRepository, RolesRepository } from '../features/access/access.repository.js';
import { AuthRepository } from '../features/auth/auth.repository.js';
import { CustomersRepository } from '../features/customers/customers.repository.js';
import { OrdersRepository } from '../features/orders/orders.repository.js';
import type { Models } from './models.js';

export type Stores = {
  auth: Pick<AuthRepository, 'findByEmail' | 'customerExists' | 'insertAccount' | 'createSession' | 'findSession' | 'deleteSession' | 'updateRbacRole'>;
  customers: Pick<CustomersRepository, 'create' | 'find' | 'list' | 'count' | 'nextSrno' | 'update' | 'delete'>;
  orders: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'update' | 'summary' | 'upcoming'>;
  features: Pick<FeaturesRepository, 'list' | 'find' | 'findByKey' | 'create' | 'delete'>;
  roles: Pick<RolesRepository, 'list' | 'find' | 'create' | 'update' | 'delete'>;
  clients: Pick<ClientsRepository, 'list' | 'find' | 'findByAccountId' | 'findByRoleId' | 'create' | 'update' | 'updateRoleNameForRole'>;
};

export function createStores(models: Models): Stores {
  return {
    auth: new AuthRepository(models),
    customers: new CustomersRepository(models.customers),
    orders: new OrdersRepository(models.orders, models.counters),
    features: new FeaturesRepository(models.features),
    roles: new RolesRepository(models.rbacRoles),
    clients: new ClientsRepository(models.clients),
  };
}
