import { Router, type RequestHandler } from 'express';
import { validate } from '../../http/validation.js';
import type { AuthController } from './auth.controller.js';
import { requireBootstrapKey, throttleAuthAttempts } from './auth.middleware.js';
import { adminBootstrapBody, loginBody } from './auth.schema.js';

export class AuthRoutes {
  readonly router = Router();

  constructor(controller: AuthController, session: RequestHandler, clock: () => Date, bootstrapKey?: string) {
    this.router.post('/login', throttleAuthAttempts(clock), validate('body', loginBody), controller.login.bind(controller));
    if (bootstrapKey) {
      this.router.post('/bootstrap/admin', throttleAuthAttempts(clock), requireBootstrapKey(bootstrapKey),
        validate('body', adminBootstrapBody), controller.createAdmin.bind(controller));
    }
    this.router.get('/me', session, controller.me.bind(controller));
    this.router.post('/logout', session, controller.logout.bind(controller));
  }
}
