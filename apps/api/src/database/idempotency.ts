import { createHash } from 'node:crypto';
import { ApiError } from '../http/errors.js';
import type { RetryMetadata } from './models.js';

export type CreateContext = { actorId: string; key?: string };
const oneDay = 24 * 60 * 60 * 1000;

export function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

export function escapeSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createWithRetry<T extends { retry?: RetryMetadata }>(
  context: CreateContext, input: object, now: Date,
  find: (filter: Record<string, string>) => Promise<T | null>,
  clearExpired: (filter: Record<string, string>, now: Date) => Promise<unknown>,
  insert: (retry?: RetryMetadata) => Promise<T>,
): Promise<T> {
  if (!context.key) return insert();

  const filter = { 'retry.actorId': context.actorId, 'retry.key': context.key };
  const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  function replay(record: T) {
    if (record.retry?.inputHash !== fingerprint) {
      throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This key was already used for a different request.');
    }
    return record;
  }

  await clearExpired(filter, now);
  const existing = await find(filter);
  if (existing) return replay(existing);
  try {
    return await insert({ actorId: context.actorId, key: context.key, inputHash: fingerprint,
      expiresAt: new Date(now.getTime() + oneDay) });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const winner = await find(filter);
    if (!winner) throw error;
    return replay(winner);
  }
}
