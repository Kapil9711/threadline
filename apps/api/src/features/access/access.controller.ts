import type { Request, Response } from 'express';
import { input } from '../../http/validation.js';
import type { ClientInput, ClientQuery, ClientUpdateInput, FeatureInput, FeatureUpdateInput, RbacRoleInput, RbacRoleUpdateInput } from './access.schema.js';
import type { AccessService } from './access.service.js';

export class AccessController {
  constructor(private readonly service: AccessService) {}

  async listFeatures(_req: Request, res: Response) {
    res.json(await this.service.listFeatures());
  }

  async createFeature(_req: Request, res: Response) {
    const created = await this.service.createFeature(input<FeatureInput>(res, 'body'));
    res.status(201).json(created);
  }

  async updateFeature(_req: Request, res: Response) {
    res.json(await this.service.updateFeature(input<{ id: string }>(res, 'params').id, input<FeatureUpdateInput>(res, 'body')));
  }

  async deleteFeature(_req: Request, res: Response) {
    await this.service.deleteFeature(input<{ id: string }>(res, 'params').id);
    res.status(204).end();
  }

  async listRoles(_req: Request, res: Response) {
    res.json(await this.service.listRoles());
  }

  async createRole(_req: Request, res: Response) {
    const created = await this.service.createRole(input<RbacRoleInput>(res, 'body'));
    res.status(201).json(created);
  }

  async updateRole(_req: Request, res: Response) {
    res.json(await this.service.updateRole(input<{ id: string }>(res, 'params').id, input<RbacRoleUpdateInput>(res, 'body')));
  }

  async deleteRole(_req: Request, res: Response) {
    await this.service.deleteRole(input<{ id: string }>(res, 'params').id);
    res.status(204).end();
  }

  async listClients(_req: Request, res: Response) {
    res.json(await this.service.listClients(input<ClientQuery>(res, 'query')));
  }

  async getClient(_req: Request, res: Response) {
    res.json(await this.service.getClient(input<{ id: string }>(res, 'params').id));
  }

  async createClient(_req: Request, res: Response) {
    const created = await this.service.createClient(input<ClientInput>(res, 'body'));
    res.location(`/api/v1/clients/${created.id}`).status(201).json(created);
  }

  async updateClient(_req: Request, res: Response) {
    res.json(await this.service.updateClient(input<{ id: string }>(res, 'params').id, input<ClientUpdateInput>(res, 'body')));
  }

  async deleteClient(_req: Request, res: Response) {
    await this.service.deleteClient(input<{ id: string }>(res, 'params').id);
    res.status(204).end();
  }
}
