import type { Request, Response } from 'express';
import type { OverviewService } from './overview.service.js';
import { scopedClientId } from '../auth/auth.middleware.js';

export class OverviewController {
  constructor(private readonly service: OverviewService) {}

  async get(_req: Request, res: Response) {
    res.json(await this.service.get(scopedClientId(res) ?? undefined));
  }
}
