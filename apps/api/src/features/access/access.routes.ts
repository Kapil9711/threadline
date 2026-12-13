import { Router, type RequestHandler } from 'express';
import { idParams, validate } from '../../http/validation.js';
import { adminOnly } from '../auth/auth.middleware.js';
import type { AccessController } from './access.controller.js';
import { clientBody, clientQuery, clientUpdateBody, featureBody, featureUpdateBody, roleBody, roleUpdateBody } from './access.schema.js';

export class FeaturesRoutes {
  readonly router = Router();

  constructor(controller: AccessController, session: RequestHandler) {
    this.router.get('/', session, controller.listFeatures.bind(controller));
    this.router.post('/', session, adminOnly, validate('body', featureBody), controller.createFeature.bind(controller));
    this.router.patch('/:id', session, adminOnly, validate('params', idParams), validate('body', featureUpdateBody), controller.updateFeature.bind(controller));
    this.router.delete('/:id', session, adminOnly, validate('params', idParams), controller.deleteFeature.bind(controller));
  }
}

export class RolesRoutes {
  readonly router = Router();

  constructor(controller: AccessController, session: RequestHandler) {
    this.router.get('/', session, adminOnly, controller.listRoles.bind(controller));
    this.router.post('/', session, adminOnly, validate('body', roleBody), controller.createRole.bind(controller));
    this.router.patch('/:id', session, adminOnly, validate('params', idParams), validate('body', roleUpdateBody), controller.updateRole.bind(controller));
    this.router.delete('/:id', session, adminOnly, validate('params', idParams), controller.deleteRole.bind(controller));
  }
}

export class ClientsRoutes {
  readonly router = Router();

  constructor(controller: AccessController, session: RequestHandler) {
    this.router.get('/', session, adminOnly, validate('query', clientQuery), controller.listClients.bind(controller));
    this.router.get('/:id', session, adminOnly, validate('params', idParams), controller.getClient.bind(controller));
    this.router.post('/', session, adminOnly, validate('body', clientBody), controller.createClient.bind(controller));
    this.router.patch('/:id', session, adminOnly, validate('params', idParams), validate('body', clientUpdateBody), controller.updateClient.bind(controller));
    this.router.delete('/:id', session, adminOnly, validate('params', idParams), controller.deleteClient.bind(controller));
  }
}
