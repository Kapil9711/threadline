import type { Models } from '../../database/models.js';
import { isDuplicateKey } from '../../database/idempotency.js';
import type { Account, Credential } from './auth.schema.js';

function publicAccount({ id, email, role, customerId, rbacRoleId }: Account): Account {
  return { id, email, role, customerId: customerId ?? null, rbacRoleId: rbacRoleId ?? null };
}

export class AuthRepository {
  constructor(private readonly models: Pick<Models, 'accounts' | 'customers' | 'sessions'>) {}

  async findByEmail(email: string): Promise<Credential | undefined> {
    const entry = await this.models.accounts.findOne({ email }).select('+passwordHash').lean().exec();
    return entry ? { ...publicAccount(entry), passwordHash: entry.passwordHash } : undefined;
  }

  async customerExists(id: string) {
    return Boolean(await this.models.customers.exists({ id }));
  }

  async insertAccount(credential: Credential): Promise<boolean> {
    try {
      await this.models.accounts.create(credential);
      return true;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }

  async createSession(tokenHash: string, accountId: string, expiresAt: number) {
    await this.models.sessions.create({ tokenHash, accountId, expiresAt: new Date(expiresAt) });
  }

  async findSession(tokenHash: string, now: number): Promise<Account | undefined> {
    const session = await this.models.sessions.findOne({ tokenHash, expiresAt: { $gt: new Date(now) } }).lean().exec();
    if (!session) return undefined;
    const account = await this.models.accounts.findOne({ id: session.accountId }).lean().exec();
    return account ? publicAccount(account) : undefined;
  }

  async deleteSession(tokenHash: string) {
    await this.models.sessions.deleteOne({ tokenHash }).exec();
  }

  async updateRbacRole(accountId: string, rbacRoleId: string) {
    await this.models.accounts.updateOne({ id: accountId }, { $set: { rbacRoleId } }).exec();
  }

  /**
   * Updates an account's email and/or password hash, returning false on duplicate email.
   */
  async updateCredentials(accountId: string, patch: { email?: string; passwordHash?: string }): Promise<boolean> {
    if (patch.email === undefined && patch.passwordHash === undefined) return true;
    try {
      await this.models.accounts.updateOne({ id: accountId }, { $set: patch }).exec();
      return true;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }
}
