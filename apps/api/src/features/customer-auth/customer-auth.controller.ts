import type { Request, RequestHandler, Response } from 'express';
import { unauthorized } from '../../http/errors.js';
import { input } from '../../http/validation.js';
import type { Customer } from '../customers/customers.schema.js';
import type { CustomerLoginInput, CustomerOrderQueryInput, PushTokenInput } from './customer-auth.schema.js';
import type { CustomerAuthService } from './customer-auth.service.js';

export type CustomerActor = {
  customer: Customer;
  clientId: string;
  shopName: string;
};

/** Middleware authenticating Bearer tokens issued for the customer mobile app. */
export function requireCustomerSession(service: CustomerAuthService): RequestHandler {
  return async (req, res, next) => {
    try {
      const header = req.header('Authorization') ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) throw unauthorized();
      const actor = await service.authenticate(token);
      res.locals.customerActor = actor;
      res.locals.customerToken = token;
      next();
    } catch (error) {
      next(error);
    }
  };
}

function customerActor(res: Response): CustomerActor {
  return res.locals.customerActor as CustomerActor;
}

/** Express controller for customer app authentication, push token registration, and order lookup. */
export class CustomerAuthController {
  constructor(
    private readonly service: CustomerAuthService,
    private readonly pushMediaSecret = 'threadline-local-media-secret',
  ) {}

  async login(_req: Request, res: Response) {
    const session = await this.service.login(input<CustomerLoginInput>(res, 'body'));
    res.json(session);
  }

  me(_req: Request, res: Response) {
    res.json(customerActor(res));
  }

  async logout(_req: Request, res: Response) {
    await this.service.logout(res.locals.customerToken as string);
    res.status(204).end();
  }

  async registerPushToken(_req: Request, res: Response) {
    const { customer, clientId } = customerActor(res);
    const { expoPushToken } = input<PushTokenInput>(res, 'body');
    const result = await this.service.registerPushToken(customer.id, clientId, expoPushToken);
    res.json(result);
  }

  async listOrders(_req: Request, res: Response) {
    const { customer, clientId } = customerActor(res);
    const query = input<CustomerOrderQueryInput>(res, 'query');
    const result = await this.service.listOrders(customer.id, clientId, query);
    res.json(result);
  }

  async getOrder(_req: Request, res: Response) {
    const { customer, clientId } = customerActor(res);
    const { id } = input<{ id: string }>(res, 'params');
    const order = await this.service.getOrder(customer.id, clientId, id);
    res.json(order);
  }

  async getOrderThumbnail(req: Request, res: Response) {
    const { id } = input<{ id: string }>(res, 'params');
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
    const media = await this.service.getOrderThumbnail(id, sig, this.pushMediaSecret);
    res.set('Content-Type', media.contentType);
    res.set('Cache-Control', 'private, max-age=3600');
    res.send(media.buffer);
  }
}
