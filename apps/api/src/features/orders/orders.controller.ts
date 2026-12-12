import type { Request, Response } from 'express';
import { idempotencyKey, input } from '../../http/validation.js';
import { actor } from '../auth/auth.middleware.js';
import type { OrderInput, OrderQuery, OrderStatus } from './orders.schema.js';
import type { OrdersService } from './orders.service.js';

export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  async list(_req: Request, res: Response) {
    res.json(await this.service.list(input<OrderQuery>(res, 'query'), actor(res)));
  }

  async get(_req: Request, res: Response) {
    res.json(await this.service.get(input<{ id: string }>(res, 'params').id, actor(res)));
  }

  async create(req: Request, res: Response) {
    const order = await this.service.create(input<OrderInput>(res, 'body'), {
      actorId: actor(res).id, key: idempotencyKey(req.header('Idempotency-Key')),
    });
    res.location(`/api/v1/orders/${order.id}`).status(201).json(order);
  }

  async update(_req: Request, res: Response) {
    res.json(await this.service.update(input<{ id: string }>(res, 'params').id, input<{ status: OrderStatus }>(res, 'body').status));
  }
}
