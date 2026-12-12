import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import { adminOnly } from '../auth/auth.middleware.js';
import type { CustomersController } from './customers.controller.js';
import { customerBody, customerQuery } from './customers.schema.js';

export class CustomersRoutes {
  readonly router = Router();

  constructor(controller: CustomersController, session: RequestHandler) {
    this.router.get('/', session, adminOnly, validate('query', customerQuery), controller.list.bind(controller));
    this.router.post('/', session, adminOnly, validate('body', customerBody), controller.create.bind(controller));
    this.router.get('/:id', session, adminOnly, validate('params', idParams), controller.get.bind(controller));
  }
}
