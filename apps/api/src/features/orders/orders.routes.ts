import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import type { AccessService } from '../access/access.service.js';
import { requireClientScope, requirePermission } from '../auth/auth.middleware.js';
import type { OrdersController } from './orders.controller.js';
import { orderBody, orderQuery, orderUpdateBody } from './orders.schema.js';

export class OrdersRoutes {
  readonly router = Router();

  constructor(controller: OrdersController, session: RequestHandler, access: AccessService) {
    this.router.get('/', session, requirePermission(access, 'orders', 'read'), requireClientScope(access), validate('query', orderQuery), controller.list.bind(controller));
    this.router.get('/:id', session, requirePermission(access, 'orders', 'read'), requireClientScope(access), validate('params', idParams), controller.get.bind(controller));
    this.router.post('/', session, requirePermission(access, 'orders', 'create'), requireClientScope(access), validate('body', orderBody), controller.create.bind(controller));
    this.router.patch('/:id', session, requirePermission(access, 'orders', 'edit'), requireClientScope(access), validate('params', idParams), validate('body', orderUpdateBody), controller.update.bind(controller));
  }
}
