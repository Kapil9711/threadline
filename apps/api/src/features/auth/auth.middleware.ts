import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler, Response } from 'express';
import { ApiError } from '../../http/errors.js';
import type { PermissionAction } from '../access/access.schema.js';
import type { AccessService } from '../access/access.service.js';
import type { Account } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export function requireSession(service: AuthService): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(req.header('Authorization') ?? '')?.[1];
    res.locals.account = await service.authenticate(token);
    res.locals.token = token;
    next();
  };
}

export function actor(res: Response): Account {
  return res.locals.account as Account;
}

export const adminOnly: RequestHandler = (_req, res, next) => {
  if (actor(res).role !== 'admin') return next(new ApiError(403, 'FORBIDDEN', 'Admin access is required.'));
  next();
};

export function requirePermission(access: AccessService, featureKey: string, action: PermissionAction): RequestHandler {
  return async (req, res, next) => {
    const actAsClientId = req.header('X-Act-As-Client')?.trim() || undefined;
    const allowed = await access.hasPermission(actor(res), featureKey, action, actAsClientId);
    if (!allowed) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
    }
    next();
  };
}

export function requireClientScope(access: AccessService): RequestHandler {
  return async (req, res, next) => {
    const account = actor(res);
    if (account.role === 'admin') {
      const clientId = req.header('X-Act-As-Client')?.trim();
      if (!clientId) return next(new ApiError(400, 'CLIENT_REQUIRED', 'Select a client before accessing shop data.'));
      const client = await access.getClient(clientId);
      res.locals.clientId = client.id;
      return next();
    }
    res.locals.clientId = account.clientId ?? null;
    next();
  };
}

export function scopedClientId(res: Response) {
  return res.locals.clientId as string | null | undefined;
}

export function requireBootstrapKey(secret: string): RequestHandler {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  const expected = hash(secret);
  return (req, _res, next) => {
    const supplied = req.header('X-Admin-Bootstrap-Key') ?? '';
    if (!timingSafeEqual(hash(supplied), expected)) {
      return next(new ApiError(403, 'ADMIN_BOOTSTRAP_FORBIDDEN', 'A valid admin bootstrap key is required.'));
    }
    next();
  };
}

export function throttleAuthAttempts(clock: () => Date): RequestHandler {
  const attempts = new Map<string, { count: number; ends: number }>();
  return (req, res, next) => {
    const now = clock().getTime();
    const address = req.ip ?? 'unknown';
    if (attempts.size >= 1000) {
      for (const [key, entry] of attempts) if (entry.ends <= now) attempts.delete(key);
    }
    let entry = attempts.get(address);
    if (!entry || entry.ends <= now) {
      if (!entry && attempts.size >= 1000) {
        res.set('Retry-After', '60');
        return next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Please try again shortly.'));
      }
      entry = { count: 0, ends: now + 60000 };
      attempts.set(address, entry);
    }
    if (++entry.count > 10) {
      res.set('Retry-After', String(Math.ceil((entry.ends - now) / 1000)));
      return next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Please try again shortly.'));
    }
    next();
  };
}
