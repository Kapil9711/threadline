import type { Models } from '../../database/models.js';

/** Repository managing customer-app bearer sessions in MongoDB. */
export class CustomerAuthRepository {
  constructor(private readonly models: Models) {}

  async createSession(tokenHash: string, customerId: string, clientId: string, expiresAt: Date): Promise<void> {
    await this.models.customerSessions.create({ tokenHash, customerId, clientId, expiresAt });
  }

  async findSession(tokenHash: string) {
    const session = await this.models.customerSessions.findOne({ tokenHash }).lean().exec();
    if (!session) return null;
    return {
      customerId: session.customerId,
      clientId: session.clientId,
      expiresAt: session.expiresAt,
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.models.customerSessions.deleteOne({ tokenHash }).exec();
  }

  async deleteCustomerSessions(customerId: string): Promise<void> {
    await this.models.customerSessions.deleteMany({ customerId }).exec();
  }
}
