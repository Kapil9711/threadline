import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler, Response } from 'express';
import { ApiError } from '../../http/errors.js';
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
