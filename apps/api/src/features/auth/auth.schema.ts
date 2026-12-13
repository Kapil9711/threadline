import { object } from '../../http/validation.js';
import type { RolePermission } from '../access/access.schema.js';

export const roles = ['admin', 'client'] as const;
export type Role = typeof roles[number];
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
export type Credential = Account & { passwordHash: string };
export type LoginInput = { email: string; password: string; role?: Role };
export type AdminBootstrapInput = { email: string; password: string };

export const loginBody = object({
  email: { type: 'string', maxLength: 254, format: 'email' },
  password: { type: 'string', minLength: 1, maxLength: 128 },
  role: { type: 'string', enum: [...roles] },
}, ['email', 'password']);

export const adminBootstrapBody = object({
  email: { type: 'string', maxLength: 254, format: 'email' },
  password: { type: 'string', minLength: 12, maxLength: 128 },
});
