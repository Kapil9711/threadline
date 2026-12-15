import { randomUUID } from 'node:crypto';
import type { Stores } from '../../database/stores.js';
import { ApiError, notFound } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import type { Account } from '../auth/auth.schema.js';
import { hashPassword } from '../auth/passwords.js';
import {
  permissionActions,
  type Client,
  type ClientInput,
  type ClientQuery,
  type ClientUpdateInput,
  type FeatureInput,
  type FeatureUpdateInput,
  type PermissionAction,
  type RbacRoleInput,
  type RbacRoleUpdateInput,
  type RolePermission,
} from './access.schema.js';

const coreFeatures = [
  { key: 'overview', name: 'Overview', showInBottomTab: true, tabOrder: 0 },
  { key: 'tasks', name: 'Tasks', showInBottomTab: true, tabOrder: 1 },
  { key: 'customers', name: 'Customers', showInBottomTab: true, tabOrder: 2 },
  { key: 'orders', name: 'Orders', showInBottomTab: true, tabOrder: 3 },
  { key: 'customer_approval', name: 'Customer Approval', showInBottomTab: false, tabOrder: 4 },
  { key: 'clients', name: 'Clients', showInBottomTab: false, tabOrder: 5 },
  { key: 'roles', name: 'Roles', showInBottomTab: false, tabOrder: 6 },
  { key: 'features', name: 'Features', showInBottomTab: false, tabOrder: 7 },
] as const;

export class AccessService {
  private seeded = false;
  private seedingPromise: Promise<void> | null = null;

  constructor(
    private readonly stores: Pick<Stores, 'features' | 'roles' | 'clients' | 'auth'>,
    private readonly clock: () => Date,
  ) {}

  async ensureCoreFeatures() {
    if (this.seeded) return;
    if (this.seedingPromise) return this.seedingPromise;
    this.seedingPromise = (async () => {
      const existingList = await this.stores.features.list();
      const existingKeys = new Set(existingList.map((feature) => feature.key));
      const missing = coreFeatures.filter((item) => !existingKeys.has(item.key));
      if (missing.length > 0) {
        const now = this.clock().toISOString();
        await Promise.all(
          missing.map((item) =>
            this.stores.features.create({
              id: randomUUID(),
              key: item.key,
              name: item.name,
              actions: [...permissionActions],
              active: true,
              showInBottomTab: item.showInBottomTab,
              tabOrder: item.tabOrder,
              createdAt: now,
              updatedAt: now,
            }),
          ),
        );
      }
      this.seeded = true;
    })().finally(() => {
      this.seedingPromise = null;
    });
    return this.seedingPromise;
  }

  async listFeatures() {
    await this.ensureCoreFeatures();
    return { items: await this.stores.features.list() };
  }

  async createFeature(input: FeatureInput) {
    await this.ensureCoreFeatures();
    const name = input.name.trim();
    const key = (input.key ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''));
    if (!name || !/^[a-z][a-z0-9_]{1,39}$/.test(key)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Check the feature name and key.', [
        { field: 'key', message: 'Use 2 to 40 lowercase letters, digits, or underscores starting with a letter.' },
      ]);
    }
    const now = this.clock().toISOString();
    const created = await this.stores.features.create({
      id: randomUUID(),
      key,
      name,
      actions: [...permissionActions],
      active: input.active ?? true,
      showInBottomTab: input.showInBottomTab ?? false,
      tabOrder: input.tabOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    });
    if (!created) throw new ApiError(409, 'FEATURE_EXISTS', 'A feature with this key already exists.');
    return created;
  }

  async updateFeature(id: string, input: FeatureUpdateInput) {
    await this.ensureCoreFeatures();
    const existing = await this.stores.features.find(id);
    if (!existing) throw notFound('Feature not found.');
    const patch: FeatureUpdateInput = {};
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Feature name is required.', [
          { field: 'name', message: 'Feature name is required.' },
        ]);
      }
      patch.name = name;
    }
    if (input.active !== undefined) patch.active = input.active;
    if (input.showInBottomTab !== undefined) patch.showInBottomTab = input.showInBottomTab;
    if (input.tabOrder !== undefined) patch.tabOrder = input.tabOrder;
    const updated = await this.stores.features.update(id, patch, this.clock().toISOString());
    if (!updated) throw notFound('Feature not found.');
    return updated;
  }

  async deleteFeature(id: string) {
    await this.ensureCoreFeatures();
    const feature = await this.stores.features.find(id);
    if (!feature) throw notFound('Feature not found.');
    await this.stores.features.delete(id);
  }

  async listRoles() {
    await this.ensureCoreFeatures();
    return { items: await this.stores.roles.list() };
  }

  async createRole(input: RbacRoleInput) {
    await this.ensureCoreFeatures();
    const name = input.name.trim();
    if (!name) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Check the role name.', [
        { field: 'name', message: 'Role name is required.' },
      ]);
    }
    const permissions = await this.normalizePermissions(input.permissions);
    const now = this.clock().toISOString();
    const created = await this.stores.roles.create({
      id: randomUUID(),
      name,
      permissions,
      createdAt: now,
      updatedAt: now,
    });
    if (!created) throw new ApiError(409, 'ROLE_EXISTS', 'A role with this name already exists.');
    return created;
  }

  async updateRole(id: string, input: RbacRoleUpdateInput) {
    await this.ensureCoreFeatures();
    const existing = await this.stores.roles.find(id);
    if (!existing) throw notFound('Role not found.');
    const patch: RbacRoleUpdateInput = {};
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Check the role name.', [
          { field: 'name', message: 'Role name is required.' },
        ]);
      }
      patch.name = name;
    }
    if (input.permissions !== undefined) {
      patch.permissions = await this.normalizePermissions(input.permissions);
    }
    const now = this.clock().toISOString();
    const updated = await this.stores.roles.update(id, patch, now);
    if (updated === null) throw new ApiError(409, 'ROLE_EXISTS', 'A role with this name already exists.');
    if (!updated) throw notFound('Role not found.');
    if (patch.name && patch.name !== existing.name) {
      await this.stores.clients.updateRoleNameForRole(id, patch.name, now);
    }
    return updated;
  }

  async deleteRole(id: string) {
    const existing = await this.stores.roles.find(id);
    if (!existing) throw notFound('Role not found.');
    const assigned = await this.stores.clients.findByRoleId(id);
    if (assigned) throw new ApiError(409, 'ROLE_IN_USE', 'Reassign clients using this role before deleting it.');
    await this.stores.roles.delete(id);
  }

  async listClients(query: ClientQuery) {
    return this.stores.clients.list(pageOptions(query));
  }

  async getClient(id: string) {
    const client = await this.stores.clients.find(id);
    if (!client) throw notFound('Client not found.');
    return client;
  }

  async createClient(input: ClientInput) {
    const role = await this.stores.roles.find(input.roleId);
    if (!role) throw notFound('Role not found.');
    const name = input.name.trim();
    const mobileNumber = input.mobileNumber.trim();
    const labelName = input.labelName.trim();
    const email = input.email.trim().toLowerCase();
    if (!name || !mobileNumber || !labelName) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Check the client fields.');
    }
    const password = input.password.trim();
    if (password.length < 8) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.', [{ field: 'password', message: 'Password must be at least 8 characters.' }]);
    }
    const accountId = randomUUID();
    const inserted = await this.stores.auth.insertAccount({
      id: accountId,
      email,
      role: 'client',
      customerId: null,
      rbacRoleId: role.id,
      passwordHash: await hashPassword(password),
    });
    if (!inserted) throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account already uses that email.');
    const now = this.clock().toISOString();
    const client: Client = {
      id: randomUUID(),
      name,
      mobileNumber,
      labelName,
      email,
      roleId: role.id,
      roleName: role.name,
      accountId,
      createdAt: now,
      updatedAt: now,
    };
    const created = await this.stores.clients.create(client);
    if (!created) throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account already uses that email.');
    return created;
  }

  async updateClient(id: string, input: ClientUpdateInput) {
    const existing = await this.stores.clients.find(id);
    if (!existing) throw notFound('Client not found.');
    const patch: Omit<ClientUpdateInput, 'password'> & { roleName?: string } = {};
    const authPatch: { email?: string; passwordHash?: string } = {};
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.mobileNumber !== undefined) patch.mobileNumber = input.mobileNumber.trim();
    if (input.labelName !== undefined) patch.labelName = input.labelName.trim();
    if (input.email !== undefined) {
      const email = input.email.trim().toLowerCase();
      patch.email = email;
      if (email !== existing.email) authPatch.email = email;
    }
    if (input.password !== undefined) {
      const password = input.password.trim();
      if (password.length < 8) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.', [{ field: 'password', message: 'Password must be at least 8 characters.' }]);
      }
      authPatch.passwordHash = await hashPassword(password);
    }
    if (authPatch.email !== undefined || authPatch.passwordHash !== undefined) {
      const updatedAuth = await this.stores.auth.updateCredentials(existing.accountId, authPatch);
      if (!updatedAuth) throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account already uses that email.');
    }
    if (input.roleId !== undefined) {
      const role = await this.stores.roles.find(input.roleId);
      if (!role) throw notFound('Role not found.');
      patch.roleId = role.id;
      patch.roleName = role.name;
      await this.stores.auth.updateRbacRole(existing.accountId, role.id);
    }
    const updated = await this.stores.clients.update(id, patch, this.clock().toISOString());
    if (!updated) throw notFound('Client not found.');
    return updated;
  }

  async deleteClient(id: string) {
    const existing = await this.stores.clients.find(id);
    if (!existing) throw notFound('Client not found.');
    await this.stores.clients.delete(id);
  }

  async enrichAccount(account: Account): Promise<Account> {
    if (account.role === 'admin') {
      return { ...account, rbacRoleId: null, rbacRoleName: null, permissions: [] };
    }
    if (!account.rbacRoleId) {
      return {
        ...account,
        rbacRoleId: null,
        rbacRoleName: null,
        permissions: [{ featureKey: 'orders', read: true, create: false, edit: false, delete: false }],
      };
    }
    const [role, client] = await Promise.all([
      this.stores.roles.find(account.rbacRoleId),
      this.stores.clients.findByAccountId(account.id),
    ]);
    return {
      ...account,
      clientId: client?.id ?? null,
      rbacRoleId: account.rbacRoleId,
      rbacRoleName: role?.name ?? null,
      permissions: role?.permissions ?? [],
    };
  }

  async resolveEffectivePermissions(account: Account, actAsClientId?: string): Promise<{
    unrestricted: boolean;
    actingAsClient: Client | null;
    permissions: RolePermission[];
  }> {
    if (account.role === 'admin') {
      if (!actAsClientId) return { unrestricted: true, actingAsClient: null, permissions: [] };
      const client = await this.stores.clients.find(actAsClientId);
      if (!client) throw notFound('Client not found.');
      const role = await this.stores.roles.find(client.roleId);
      return { unrestricted: false, actingAsClient: client, permissions: role?.permissions ?? [] };
    }
    if (account.permissions !== undefined) {
      return { unrestricted: false, actingAsClient: null, permissions: account.permissions };
    }
    const enriched = await this.enrichAccount(account);
    return { unrestricted: false, actingAsClient: null, permissions: enriched.permissions ?? [] };
  }

  async hasPermission(account: Account, featureKey: string, action: PermissionAction, actAsClientId?: string) {
    const resolved = await this.resolveEffectivePermissions(account, actAsClientId);
    if (resolved.unrestricted) return true;
    return resolved.permissions.some((item) => item.featureKey === featureKey && item[action]);
  }

  private async normalizePermissions(permissions: RolePermission[]): Promise<RolePermission[]> {
    const allFeatures = await this.stores.features.list();
    const validKeys = new Set(allFeatures.map((item) => item.key));
    const map = new Map<string, RolePermission>();
    for (const perm of permissions) {
      if (!validKeys.has(perm.featureKey)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown feature key in role permissions.', [
          { field: 'permissions', message: `Unknown feature: ${perm.featureKey}` },
        ]);
      }
      map.set(perm.featureKey, {
        featureKey: perm.featureKey,
        read: Boolean(perm.read),
        create: Boolean(perm.create),
        edit: Boolean(perm.edit),
        delete: Boolean(perm.delete),
      });
    }
    return [...map.values()];
  }
}
