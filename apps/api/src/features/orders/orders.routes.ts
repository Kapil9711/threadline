import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import { adminOnly } from '../auth/auth.middleware.js';
import type { OrdersController } from './orders.controller.js';
import { orderBody, orderQuery, statusBody } from './orders.schema.js';

export class OrdersRoutes {
  readonly router = Router();

  constructor(controller: OrdersController, session: RequestHandler) {
    this.router.get('/', session, validate('query', orderQuery), controller.list.bind(controller));
    this.router.get('/:id', session, validate('params', idParams), controller.get.bind(controller));
    this.router.post('/', session, adminOnly, validate('body', orderBody), controller.create.bind(controller));
    this.router.patch('/:id', session, adminOnly, validate('params', idParams), validate('body', statusBody), controller.update.bind(controller));
  }
}
