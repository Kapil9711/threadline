import assert from 'node:assert/strict';
import test from 'node:test';
import type { Session } from '../src/api/types.ts';
import { createAuthStore } from '../src/features/auth/store.ts';

const session: Session = {
  token: 'test-token', tokenType: 'Bearer', expiresAt: '2026-12-15T00:00:00.000Z',
  account: { id: 'admin', email: 'owner@example.test', role: 'admin', customerId: null },
};
const today = () => Date.parse('2026-12-14T00:00:00.000Z');

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    async read() { return value; },
    async write(next: string | null) { value = next; },
  };
}

test('a new app instance waits for storage and restores a valid signed-in session', async () => {
  const storage = memoryStorage();
  await createAuthStore(storage, today).getState().beginSession(session);

  const reloaded = createAuthStore(storage, today);
  assert.equal(reloaded.getState().ready, false);
  const restore = reloaded.getState().restoreSession();
  assert.equal(reloaded.getState().restoreSession(), restore);
  await restore;

  assert.equal(reloaded.getState().ready, true);
  assert.deepEqual(reloaded.getState().session, session);
  assert.equal(reloaded.getState().revision, 1);
});

test('sign-out clears the saved session and a stale 401 leaves the current session untouched', async () => {
  const storage = memoryStorage(JSON.stringify(session));
  const store = createAuthStore(storage, today);
  await store.getState().restoreSession();
  await store.getState().endSession('previous-token', true);
  assert.deepEqual(store.getState().session, session);
  await store.getState().endSession(session.token);
  assert.equal(await storage.read(), null);

  const reloaded = createAuthStore(storage, today);
  await reloaded.getState().restoreSession();
  assert.equal(reloaded.getState().session, null);
});

test('startup discards expired and malformed sessions and recovers when storage is unavailable', async () => {
  for (const [saved, expired] of [[JSON.stringify(session), true], ['{broken', false]] as const) {
    const storage = memoryStorage(saved);
    const store = createAuthStore(storage, () => Date.parse(session.expiresAt));
    await store.getState().restoreSession();
    assert.equal(store.getState().ready, true);
    assert.equal(store.getState().session, null);
    assert.equal(store.getState().expired, expired);
    assert.equal(await storage.read(), null);
  }

  const storage = memoryStorage();
  const unavailable = createAuthStore({ ...storage, async read() { throw new Error('Unavailable'); } }, today);
  await unavailable.getState().restoreSession();
  assert.equal(unavailable.getState().ready, true);
  await unavailable.getState().beginSession(session);
  assert.deepEqual(unavailable.getState().session, session);
});

test('a late storage read cannot revive a session after a sign-out', async () => {
  const staleRead = Promise.withResolvers<string | null>();
  const storage = memoryStorage(JSON.stringify(session));
  const store = createAuthStore({ ...storage, read: () => staleRead.promise }, today);
  const restoring = store.getState().restoreSession();
  await store.getState().endSession();
  staleRead.resolve(JSON.stringify(session));
  await restoring;
  assert.equal(store.getState().session, null);
  assert.equal(await storage.read(), null);
});
