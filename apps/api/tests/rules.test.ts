import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAdvance, isOverdue } from '../src/features/orders/orders.service.js';
import { shopDay, upcomingEnd, weekBounds } from '../src/calendar.js';
import { createWithRetry, escapeSearch } from '../src/database/idempotency.js';
import type { RetryMetadata } from '../src/database/models.js';

test('calendar boundaries use the shop timezone and cross year boundaries', () => {
  assert.equal(shopDay(new Date('2026-12-31T18:29:59Z'), 'Asia/Kolkata'), '2026-12-31');
  assert.equal(shopDay(new Date('2026-12-31T18:30:00Z'), 'Asia/Kolkata'), '2027-01-01');
  assert.deepEqual(weekBounds('2027-01-01'), { weekStart: '2026-12-28', weekEnd: '2027-01-03' });
  assert.deepEqual(weekBounds('2027-01-03'), { weekStart: '2026-12-28', weekEnd: '2027-01-03' });
  assert.equal(upcomingEnd('2026-12-13', 7), '2026-12-20');
  assert.equal(upcomingEnd('2026-12-28', 7), '2027-01-04');
});

test('overdue is based on the promised day and collected orders never become overdue', () => {
  assert.equal(isOverdue({ status: 'ready', fulfillmentDate: '2026-12-13' }, '2026-12-14'), true);
  assert.equal(isOverdue({ status: 'collected', fulfillmentDate: '2026-12-13' }, '2026-12-14'), false);
  assert.equal(isOverdue({ status: 'received', fulfillmentDate: '2026-12-14' }, '2026-12-14'), false);
  assert.equal(canAdvance('received', 'ready'), false);
  assert.equal(canAdvance('ready', 'in_progress'), false);
  assert.equal(canAdvance('ready', 'collected'), true);
  assert.equal(canAdvance('collected', 'collected'), true);
});

test('Mongo search escapes regex operators supplied by the user', () => {
  const query = '+91 [0-9].*?';
  const search = new RegExp(escapeSearch(query));
  assert.equal(search.test(query), true);
  assert.equal(search.test('+91 1234567890'), false);
});

test('a duplicate-key race replays the winning record only for the same input', async () => {
  const time = new Date('2026-12-14T00:00:00Z');
  let winner: { id: string; retry: RetryMetadata } | undefined;
  const context = { actorId: 'admin', key: 'retry-create-001' };
  const find = async () => winner ?? null;
  const clearExpired = async () => undefined;
  const input = { name: 'Example' };
  const result = await createWithRetry(context, input, time, find, clearExpired, async (retry) => {
    assert.ok(retry);
    winner = { id: 'created-by-other-request', retry };
    throw Object.assign(new Error('duplicate key'), { code: 11000 });
  });
  assert.equal(result.id, 'created-by-other-request');
  await assert.rejects(createWithRetry(context, { name: 'Different' }, time, find, clearExpired, async () => {
    throw new Error('Should not insert a second record');
  }), { status: 409, code: 'IDEMPOTENCY_CONFLICT' });
});
