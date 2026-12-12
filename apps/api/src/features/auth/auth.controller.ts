import type { Request, Response } from 'express';
import { input } from '../../http/validation.js';
import { actor } from './auth.middleware.js';
import type { AdminBootstrapInput, LoginInput } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  async login(_req: Request, res: Response) {
    const session = await this.service.login(input<LoginInput>(res, 'body'));
    res.json(session);
  }

  async createAdmin(_req: Request, res: Response) {
    const { email, password } = input<AdminBootstrapInput>(res, 'body');
    const account = await this.service.provision(email, password, 'admin', null);
    res.status(201).json(account);
  }

  me(_req: Request, res: Response) {
    res.json(actor(res));
  }

  async logout(_req: Request, res: Response) {
    await this.service.logout(res.locals.token as string);
    res.status(204).end();
  }
}
