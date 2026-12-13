import { Router, type RequestHandler } from 'express';
import type { AccessService } from '../access/access.service.js';
import { requireClientScope, requirePermission } from '../auth/auth.middleware.js';
import type { OverviewController } from './overview.controller.js';

export class OverviewRoutes {
  readonly router = Router();

  constructor(controller: OverviewController, session: RequestHandler, access: AccessService) {
    this.router.get('/', session, requirePermission(access, 'overview', 'read'), requireClientScope(access), controller.get.bind(controller));
  }
}
