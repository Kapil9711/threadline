import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import type { AccessService } from '../access/access.service.js';
import { requireClientScope, requirePermission } from '../auth/auth.middleware.js';
import type { CustomersController } from './customers.controller.js';
import { customerBody, customerQuery, customerUpdateBody } from './customers.schema.js';

export class CustomersRoutes {
  readonly router = Router();

  constructor(controller: CustomersController, session: RequestHandler, access: AccessService) {
    this.router.get('/', session, requirePermission(access, 'customers', 'read'), requireClientScope(access), validate('query', customerQuery), controller.list.bind(controller));
    this.router.get('/next-srno', session, requirePermission(access, 'customers', 'create'), requireClientScope(access), controller.nextSrno.bind(controller));
    this.router.post('/', session, requirePermission(access, 'customers', 'create'), requireClientScope(access), validate('body', customerBody), controller.create.bind(controller));
    this.router.get('/:id', session, requirePermission(access, 'customers', 'read'), requireClientScope(access), validate('params', idParams), controller.get.bind(controller));
    this.router.patch('/:id', session, requirePermission(access, 'customers', 'edit'), requireClientScope(access), validate('params', idParams), validate('body', customerUpdateBody), controller.update.bind(controller));
    this.router.delete('/:id', session, requirePermission(access, 'customers', 'delete'), requireClientScope(access), validate('params', idParams), controller.delete.bind(controller));
  }
}
