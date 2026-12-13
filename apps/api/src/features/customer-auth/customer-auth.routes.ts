import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import { throttleAuthAttempts } from '../auth/auth.middleware.js';
import type { CustomerAuthController } from './customer-auth.controller.js';
import { customerLoginBody, customerOrderQuery, pushTokenBody } from './customer-auth.schema.js';

/** Express routes for customer-app authentication, push tokens, and customer orders. */
export class CustomerAuthRoutes {
  readonly router = Router();

  constructor(controller: CustomerAuthController, customerSession: RequestHandler, clock: () => Date) {
    this.router.post('/login', throttleAuthAttempts(clock), validate('body', customerLoginBody), controller.login.bind(controller));
    this.router.get('/me', customerSession, controller.me.bind(controller));
    this.router.post('/logout', customerSession, controller.logout.bind(controller));
    this.router.post('/push-token', customerSession, validate('body', pushTokenBody), controller.registerPushToken.bind(controller));
    this.router.get('/orders', customerSession, validate('query', customerOrderQuery), controller.listOrders.bind(controller));
    this.router.get('/orders/:id', customerSession, validate('params', idParams), controller.getOrder.bind(controller));
    this.router.get('/orders/:id/thumbnail', validate('params', idParams), controller.getOrderThumbnail.bind(controller));
  }
}
