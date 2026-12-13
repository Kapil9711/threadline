import type { Request, Response } from 'express';
import type { PageQuery } from '../../http/pagination.js';
import { idempotencyKey, input } from '../../http/validation.js';
import { actor, scopedClientId } from '../auth/auth.middleware.js';
import type { CustomerInput } from './customers.schema.js';
import type { CustomersService } from './customers.service.js';

export class CustomersController {
  constructor(private readonly service: CustomersService) {}

  async create(req: Request, res: Response) {
    const record = await this.service.create(input<CustomerInput>(res, 'body'), {
      actorId: actor(res).id, key: idempotencyKey(req.header('Idempotency-Key')),
    }, scopedClientId(res)!);
    res.location(`/api/v1/customers/${record.id}`).status(201).json(record);
  }

  async nextSrno(_req: Request, res: Response) {
    res.json({ nextSrno: await this.service.nextSrno(scopedClientId(res)!) });
  }

  async get(_req: Request, res: Response) {
    res.json(await this.service.get(input<{ id: string }>(res, 'params').id, scopedClientId(res) ?? undefined));
  }

  async update(_req: Request, res: Response) {
    res.json(await this.service.update(
      input<{ id: string }>(res, 'params').id,
      input<CustomerInput>(res, 'body'),
      scopedClientId(res)!,
    ));
  }

  async delete(_req: Request, res: Response) {
    await this.service.delete(input<{ id: string }>(res, 'params').id, scopedClientId(res)!);
    res.status(204).end();
  }

  async list(_req: Request, res: Response) {
    res.json(await this.service.list(input<PageQuery>(res, 'query'), scopedClientId(res) ?? undefined));
  }
}
