import { ClientsRepository, FeaturesRepository, RolesRepository } from '../features/access/access.repository.js';
import { AuthRepository } from '../features/auth/auth.repository.js';
import { CustomerAuthRepository } from '../features/customer-auth/customer-auth.repository.js';
import { CustomersRepository } from '../features/customers/customers.repository.js';
import { OrdersRepository } from '../features/orders/orders.repository.js';
import type { Models } from './models.js';

export type Stores = {
  auth: Pick<AuthRepository, 'findByEmail' | 'customerExists' | 'insertAccount' | 'createSession' | 'findSession' | 'deleteSession' | 'updateRbacRole' | 'updateCredentials'>;
  customerAuth: Pick<CustomerAuthRepository, 'createSession' | 'findSession' | 'deleteSession' | 'deleteCustomerSessions'>;
  customers: Pick<CustomersRepository, 'create' | 'find' | 'findByPhone' | 'setPushToken' | 'getPushToken' | 'list' | 'count' | 'nextSrno' | 'update' | 'delete'>;
  orders: Pick<OrdersRepository, 'create' | 'find' | 'list' | 'update' | 'summary' | 'upcoming' | 'findReadyForReminder' | 'markReadyReminderSent'>;
  features: Pick<FeaturesRepository, 'list' | 'find' | 'findByKey' | 'create' | 'update' | 'delete'>;
  roles: Pick<RolesRepository, 'list' | 'find' | 'create' | 'update' | 'delete'>;
  clients: Pick<ClientsRepository, 'list' | 'find' | 'findByAccountId' | 'findByRoleId' | 'create' | 'update' | 'updateRoleNameForRole' | 'delete'>;
};

export function createStores(models: Models): Stores {
  return {
    auth: new AuthRepository(models),
    customerAuth: new CustomerAuthRepository(models),
    customers: new CustomersRepository(models.customers),
    orders: new OrdersRepository(models.orders, models.counters),
    features: new FeaturesRepository(models.features),
    roles: new RolesRepository(models.rbacRoles),
    clients: new ClientsRepository(models.clients),
  };
}
