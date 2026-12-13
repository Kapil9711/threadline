import type { PageQuery } from '../../http/pagination.js';
import { object, pageProperties, uuid } from '../../http/validation.js';

export const permissionActions = ['read', 'create', 'edit', 'delete'] as const;
export type PermissionAction = typeof permissionActions[number];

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

export type RolePermission = {
  featureKey: string;
  read: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
};

export type RbacRole = {
  id: string;
  name: string;
  permissions: RolePermission[];
  createdAt: string;
  updatedAt: string;
};

export type RbacRoleInput = { name: string; permissions: RolePermission[] };
export type RbacRoleUpdateInput = { name?: string; permissions?: RolePermission[] };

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

export type ClientQuery = PageQuery;

export const featureKeyPattern = '^[a-z][a-z0-9_]{1,39}$';

export const featureBody = object({
  name: { type: 'string', minLength: 1, maxLength: 60 },
  key: { type: 'string', pattern: featureKeyPattern },
  active: { type: 'boolean' },
  showInBottomTab: { type: 'boolean' },
  tabOrder: { type: 'integer', minimum: 0, maximum: 999 },
}, ['name']);

export const featureUpdateBody = {
  ...object({
    name: { type: 'string', minLength: 1, maxLength: 60 },
    active: { type: 'boolean' },
    showInBottomTab: { type: 'boolean' },
    tabOrder: { type: 'integer', minimum: 0, maximum: 999 },
  }, []),
  minProperties: 1,
};

export const rolePermissionSchema = object({
  featureKey: { type: 'string', pattern: featureKeyPattern },
  read: { type: 'boolean' },
  create: { type: 'boolean' },
  edit: { type: 'boolean' },
  delete: { type: 'boolean' },
});

export const roleBody = object({
  name: { type: 'string', minLength: 1, maxLength: 60 },
  permissions: { type: 'array', items: rolePermissionSchema },
});

export const roleUpdateBody = {
  ...object({
    name: { type: 'string', minLength: 1, maxLength: 60 },
    permissions: { type: 'array', items: rolePermissionSchema },
  }, []),
  minProperties: 1,
};

export const clientBody = object({
  name: { type: 'string', minLength: 1, maxLength: 120 },
  mobileNumber: { type: 'string', minLength: 7, maxLength: 32 },
  labelName: { type: 'string', minLength: 1, maxLength: 80 },
  email: { type: 'string', maxLength: 254, format: 'email' },
  password: { type: 'string', minLength: 8, maxLength: 128 },
  roleId: uuid,
});

export const clientUpdateBody = {
  ...object({
    name: { type: 'string', minLength: 1, maxLength: 120 },
    mobileNumber: { type: 'string', minLength: 7, maxLength: 32 },
    labelName: { type: 'string', minLength: 1, maxLength: 80 },
    email: { type: 'string', maxLength: 254, format: 'email' },
    password: { type: 'string', minLength: 8, maxLength: 128 },
    roleId: uuid,
  }, []),
  minProperties: 1,
};

export const clientQuery = object(pageProperties, []);
