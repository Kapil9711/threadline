import type { FilterQuery } from 'mongoose';
import { escapeSearch, isDuplicateKey } from '../../database/idempotency.js';
import type { Models } from '../../database/models.js';
import { pageResult, type pageOptions } from '../../http/pagination.js';
import type { Client, ClientUpdateInput, Feature, FeatureUpdateInput, RbacRole, RbacRoleUpdateInput, RolePermission } from './access.schema.js';

function publicFeature({ id, key, name, actions, active, showInBottomTab, tabOrder, createdAt, updatedAt }: Feature): Feature {
  return {
    id,
    key,
    name,
    actions: [...actions],
    active: active !== false,
    showInBottomTab: Boolean(showInBottomTab),
    tabOrder: typeof tabOrder === 'number' && Number.isFinite(tabOrder) ? tabOrder : 0,
    createdAt,
    updatedAt,
  };
}

function publicPermission({ featureKey, read, create, edit, delete: del }: RolePermission): RolePermission {
  return { featureKey, read: Boolean(read), create: Boolean(create), edit: Boolean(edit), delete: Boolean(del) };
}

function publicRole({ id, name, permissions, createdAt, updatedAt }: RbacRole): RbacRole {
  return { id, name, permissions: permissions.map(publicPermission), createdAt, updatedAt };
}

function publicClient({
  id, name, mobileNumber, labelName, email, roleId, roleName, accountId, createdAt, updatedAt,
}: Client): Client {
  return { id, name, mobileNumber, labelName, email, roleId, roleName, accountId, createdAt, updatedAt };
}

export class FeaturesRepository {
  constructor(private readonly model: Models['features']) {}

  async list() {
    const items = await this.model.find({}).sort({ tabOrder: 1, name: 1, id: 1 }).lean().exec();
    return items.map(publicFeature);
  }

  async find(id: string) {
    const row = await this.model.findOne({ id }).lean().exec();
    return row ? publicFeature(row) : undefined;
  }

  async findByKey(key: string) {
    const row = await this.model.findOne({ key }).lean().exec();
    return row ? publicFeature(row) : undefined;
  }

  async create(feature: Feature): Promise<Feature | null> {
    try {
      const created = await this.model.create(feature);
      return publicFeature(created);
    } catch (error) {
      if (isDuplicateKey(error)) return null;
      throw error;
    }
  }

  async update(id: string, patch: FeatureUpdateInput, timestamp: string) {
    const updated = await this.model.findOneAndUpdate(
      { id },
      { $set: { ...patch, updatedAt: timestamp } },
      { new: true, runValidators: true },
    ).lean().exec();
    return updated ? publicFeature(updated) : undefined;
  }

  async delete(id: string) {
    const result = await this.model.deleteOne({ id }).exec();
    return result.deletedCount === 1;
  }
}

export class RolesRepository {
  constructor(private readonly model: Models['rbacRoles']) {}

  async list() {
    const items = await this.model.find({}).sort({ name: 1, id: 1 }).lean().exec();
    return items.map(publicRole);
  }

  async find(id: string) {
    const row = await this.model.findOne({ id }).lean().exec();
    return row ? publicRole(row) : undefined;
  }

  async create(role: RbacRole): Promise<RbacRole | null> {
    try {
      const created = await this.model.create(role);
      return publicRole(created);
    } catch (error) {
      if (isDuplicateKey(error)) return null;
      throw error;
    }
  }

  async update(id: string, patch: RbacRoleUpdateInput, timestamp: string): Promise<RbacRole | null | undefined> {
    try {
      const updated = await this.model.findOneAndUpdate(
        { id },
        { $set: { ...patch, updatedAt: timestamp } },
        { new: true, runValidators: true },
      ).lean().exec();
      return updated ? publicRole(updated) : undefined;
    } catch (error) {
      if (isDuplicateKey(error)) return null;
      throw error;
    }
  }

  async delete(id: string) {
    const result = await this.model.deleteOne({ id }).exec();
    return result.deletedCount === 1;
  }
}

export class ClientsRepository {
  constructor(private readonly model: Models['clients']) {}

  async list(options: ReturnType<typeof pageOptions>) {
    const filter: FilterQuery<Client> = {};
    if (options.q) {
      const pattern = new RegExp(escapeSearch(options.q), 'i');
      filter.$or = [
        { name: pattern },
        { labelName: pattern },
        { mobileNumber: pattern },
        { email: pattern },
      ];
    }
    const [items, count] = await Promise.all([
      this.model.find(filter).sort({ name: 1, id: 1 }).skip(options.offset).limit(options.pageSize).lean().exec(),
      this.model.countDocuments(filter).exec(),
    ]);
    return pageResult(items.map(publicClient), count, options);
  }

  async find(id: string) {
    const row = await this.model.findOne({ id }).lean().exec();
    return row ? publicClient(row) : undefined;
  }

  async findByAccountId(accountId: string) {
    const row = await this.model.findOne({ accountId }).lean().exec();
    return row ? publicClient(row) : undefined;
  }

  async findByRoleId(roleId: string) {
    const row = await this.model.findOne({ roleId }).lean().exec();
    return row ? publicClient(row) : undefined;
  }

  async create(client: Client): Promise<Client | null> {
    try {
      const created = await this.model.create(client);
      return publicClient(created);
    } catch (error) {
      if (isDuplicateKey(error)) return null;
      throw error;
    }
  }

  async update(id: string, patch: Omit<ClientUpdateInput, 'password'> & { roleName?: string }, timestamp: string) {
    const updated = await this.model.findOneAndUpdate(
      { id },
      { $set: { ...patch, updatedAt: timestamp } },
      { new: true, runValidators: true },
    ).lean().exec();
    return updated ? publicClient(updated) : undefined;
  }

  async updateRoleNameForRole(roleId: string, roleName: string, timestamp: string) {
    await this.model.updateMany({ roleId }, { $set: { roleName, updatedAt: timestamp } }).exec();
  }

  async delete(id: string) {
    const result = await this.model.deleteOne({ id }).exec();
    return result.deletedCount === 1;
  }
}
