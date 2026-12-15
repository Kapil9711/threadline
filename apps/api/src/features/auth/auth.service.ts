import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ApiError, notFound, unauthorized } from '../../http/errors.js';
import type { AccessService } from '../access/access.service.js';
import { loginBody, type Account, type LoginInput, type Role } from './auth.schema.js';
import type { AuthRepository } from './auth.repository.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { schemaValidator } from '../../http/validation.js';

const validateCredential = schemaValidator().compile(loginBody);
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

export class AuthService {
  private activeLogins = 0;

  constructor(
    private readonly repository: Pick<AuthRepository, 'findByEmail' | 'customerExists' | 'insertAccount' | 'createSession' | 'findSession' | 'deleteSession'>,
    private readonly clock: () => Date,
    private readonly access?: Pick<AccessService, 'enrichAccount'>,
  ) {}

  async login(input: LoginInput) {
    if (this.activeLogins >= 4) throw new ApiError(429, 'TOO_MANY_REQUESTS', 'Please try again shortly.');
    this.activeLogins++;
    try {
      const credential = await this.repository.findByEmail(input.email.toLowerCase());
      const valid = await verifyPassword(input.password, credential?.passwordHash);
      if (!credential || !valid || (input.role && input.role !== credential.role)) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email, password, or selected role is incorrect.');
      }
      const { passwordHash: _secret, ...rawAccount } = credential;
      const account = this.access ? await this.access.enrichAccount(rawAccount) : rawAccount;
      const token = randomBytes(32).toString('base64url');
      const now = this.clock().getTime();
      const expiresAt = now + sessionLifetime;
      await this.repository.createSession(digest(token), account.id, expiresAt);
      return { token, tokenType: 'Bearer', expiresAt: new Date(expiresAt).toISOString(), account };
    } finally {
      this.activeLogins--;
    }
  }

  async authenticate(token: string | undefined): Promise<Account> {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw unauthorized();
    const account = await this.repository.findSession(digest(token), this.clock().getTime());
    if (!account) throw unauthorized();
    return this.access ? this.access.enrichAccount(account) : account;
  }

  logout(token: string) {
    return this.repository.deleteSession(digest(token));
  }

  async provision(email: string, password: string, role: Role, customerId: string | null) {
    email = email.trim().toLowerCase();
    if (!validateCredential({ email, password, role }) || [...password].length < 12) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Use a valid email and a password of 12 to 128 characters.');
    }
    if ((role === 'client') !== (customerId !== null)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Only a client account must specify a customer ID.');
    }
    if (customerId && !(await this.repository.customerExists(customerId))) throw notFound('Customer not found.');
    const account = { id: randomUUID(), email, role, customerId };
    if (!(await this.repository.insertAccount({ ...account, passwordHash: await hashPassword(password) }))) {
      throw new ApiError(409, 'ACCOUNT_EXISTS', 'An account already uses that email or customer.');
    }
    return account;
  }
}
