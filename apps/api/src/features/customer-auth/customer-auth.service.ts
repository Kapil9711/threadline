import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Stores } from '../../database/stores.js';
import { ApiError, notFound, unauthorized } from '../../http/errors.js';
import { pageOptions } from '../../http/pagination.js';
import { verifyOrderThumbnailSignature } from '../notifications/push.service.js';
import type { OrderStatus } from '../orders/orders.schema.js';
import type { CustomerLoginInput, CustomerOrderQueryInput } from './customer-auth.schema.js';

const customerSessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const activeStatuses: readonly OrderStatus[] = ['received', 'in_progress', 'ready'];
const historyStatuses: readonly OrderStatus[] = ['collected', 'cancelled'];

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

/** Handles phone-based customer login, session authentication, push token registration, and order queries. */
export class CustomerAuthService {
  constructor(
    private readonly customerAuth: Stores['customerAuth'],
    private readonly customers: Stores['customers'],
    private readonly orders: Stores['orders'],
    private readonly clients: Stores['clients'],
    private readonly clock: () => Date,
  ) {}

  async login({ clientId, phone, name }: CustomerLoginInput) {
    const client = await this.clients.find(clientId);
    if (!client) {
      throw new ApiError(404, 'CLIENT_NOT_FOUND', 'Tailor shop was not found.');
    }

    const trimmedPhone = phone.trim();
    const customer = await this.customers.findByPhone(clientId, trimmedPhone);
    if (!customer) {
      const trimmedName = name?.trim() ?? '';
      if (trimmedName) {
        const digits = trimmedPhone.replace(/\D/g, '');
        if (!/^\d{7,15}$/.test(digits)) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'Check the request fields.', [
            { field: 'phone', message: 'Use 7 to 15 phone digits.' },
          ]);
        }
        const now = this.clock();
        const timestamp = now.toISOString();
        const value = { name: trimmedName, phone: trimmedPhone, address: '', verified: false };
        try {
          await this.customers.create(
            { id: randomUUID(), ...value, clientId, createdAt: timestamp, updatedAt: timestamp },
            { ...value, clientId },
            { actorId: clientId, key: `customer-register:${clientId}:${digits}` },
            now,
          );
        } catch (error) {
          if (!(error instanceof ApiError && error.code === 'CUSTOMER_PHONE_EXISTS')) {
            throw error;
          }
        }
      }
      throw new ApiError(
        403,
        'CUSTOMER_NOT_VERIFIED',
        'Your number is not verified by Sunrise Tailors yet. Please ask the shop to verify your account.',
      );
    }

    if (!customer.verified) {
      throw new ApiError(
        403,
        'CUSTOMER_NOT_VERIFIED',
        'Your number is not verified by Sunrise Tailors yet. Please ask the shop to verify your account.',
      );
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(this.clock().getTime() + customerSessionLifetimeMs);
    await this.customerAuth.createSession(hashToken(token), customer.id, clientId, expiresAt);

    return {
      token,
      expiresAt: expiresAt.toISOString(),
      customer,
      shopName: client.labelName || client.name,
    };
  }

  async authenticate(token: string) {
    const tokenHash = hashToken(token);
    const session = await this.customerAuth.findSession(tokenHash);
    if (!session || session.expiresAt <= this.clock()) {
      throw unauthorized();
    }

    const customer = await this.customers.find(session.customerId, session.clientId);
    if (!customer || !customer.verified) {
      await this.customerAuth.deleteSession(tokenHash);
      throw new ApiError(
        403,
        'CUSTOMER_NOT_VERIFIED',
        'Your number is not verified by Sunrise Tailors yet. Please ask the shop to verify your account.',
      );
    }

    const client = await this.clients.find(session.clientId);
    return {
      customer,
      clientId: session.clientId,
      shopName: client?.labelName || client?.name || 'Sunrise Tailors',
    };
  }

  async logout(token: string) {
    await this.customerAuth.deleteSession(hashToken(token));
  }

  async registerPushToken(customerId: string, clientId: string, expoPushToken: string) {
    await this.customers.setPushToken(customerId, clientId, expoPushToken);
    return { registered: true };
  }

  async listOrders(customerId: string, clientId: string, query: CustomerOrderQueryInput) {
    const statusFilter = query.status
      ?? (query.tab === 'active' ? activeStatuses : query.tab === 'history' ? historyStatuses : undefined);
    return this.orders.list(pageOptions(query), statusFilter, customerId, clientId);
  }

  async getOrder(customerId: string, clientId: string, orderId: string) {
    const order = await this.orders.find(orderId, clientId);
    if (!order || order.customerId !== customerId) {
      throw notFound('Order not found.');
    }
    return order;
  }

  async getOrderThumbnail(orderId: string, signature: string, secret: string) {
    const order = await this.orders.find(orderId);
    if (!order || !order.thumbnailImage) {
      throw notFound('Order thumbnail not found.');
    }
    if (!verifyOrderThumbnailSignature(order.id, order.updatedAt, signature, secret)) {
      throw new ApiError(403, 'FORBIDDEN', 'Invalid thumbnail signature.');
    }
    const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(order.thumbnailImage);
    if (!match) {
      throw notFound('Order thumbnail not found.');
    }
    return {
      contentType: match[1],
      buffer: Buffer.from(match[2], 'base64'),
    };
  }
}
