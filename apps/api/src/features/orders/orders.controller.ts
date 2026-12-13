import type { Request, Response } from 'express';
import { idempotencyKey, input } from '../../http/validation.js';
import { actor, scopedClientId } from '../auth/auth.middleware.js';
import type { OrderInput, OrderQuery, OrderUpdateInput } from './orders.schema.js';
import type { OrdersService } from './orders.service.js';

export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  async list(_req: Request, res: Response) {
    res.json(await this.service.list(input<OrderQuery>(res, 'query'), actor(res), scopedClientId(res) ?? undefined));
  }

  async get(_req: Request, res: Response) {
    res.json(await this.service.get(input<{ id: string }>(res, 'params').id, actor(res), scopedClientId(res) ?? undefined));
  }

  async create(req: Request, res: Response) {
    const order = await this.service.create(input<OrderInput>(res, 'body'), {
      actorId: actor(res).id, key: idempotencyKey(req.header('Idempotency-Key')),
    }, scopedClientId(res)!);
    res.location(`/api/v1/orders/${order.id}`).status(201).json(order);
  }

  async update(_req: Request, res: Response) {
    res.json(await this.service.update(input<{ id: string }>(res, 'params').id, input<OrderUpdateInput>(res, 'body'), scopedClientId(res) ?? undefined));
  }
}
