import type { Request, Response } from 'express';
import type { PageQuery } from '../../http/pagination.js';
import { idempotencyKey, input } from '../../http/validation.js';
import { actor } from '../auth/auth.middleware.js';
import type { CustomerInput } from './customers.schema.js';
import type { CustomersService } from './customers.service.js';

export class CustomersController {
  constructor(private readonly service: CustomersService) {}

  async create(req: Request, res: Response) {
    const record = await this.service.create(input<CustomerInput>(res, 'body'), {
      actorId: actor(res).id, key: idempotencyKey(req.header('Idempotency-Key')),
    });
    res.location(`/api/v1/customers/${record.id}`).status(201).json(record);
  }

  async get(_req: Request, res: Response) {
    res.json(await this.service.get(input<{ id: string }>(res, 'params').id));
  }

  async list(_req: Request, res: Response) {
    res.json(await this.service.list(input<PageQuery>(res, 'query')));
  }
}
