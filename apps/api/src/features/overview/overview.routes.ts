import { Router, type RequestHandler } from 'express';
import { adminOnly } from '../auth/auth.middleware.js';
import type { OverviewController } from './overview.controller.js';

export class OverviewRoutes {
  readonly router = Router();

  constructor(controller: OverviewController, session: RequestHandler) {
    this.router.get('/', session, adminOnly, controller.get.bind(controller));
  }
}
