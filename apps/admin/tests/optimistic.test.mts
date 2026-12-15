import { QueryClient } from '@tanstack/react-query';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { patchEntityInCaches, removeEntityFromCaches, rollbackQueries, snapshotQueries } from '../src/api/optimistic.ts';

type Item = { id: string; name: string };

test('optimistic patchEntityInCaches updates page, infinite, array, and detail caches and rolls back cleanly', async () => {
  const client = new QueryClient();
  const scope = ['session', 1, 'orders'] as const;
  const pageKey = [...scope, 'list', 1] as const;
  const infiniteKey = [...scope, 'infinite'] as const;
  const arrayKey = [...scope, 'array'] as const;
  const detailKey = [...scope, 'detail', 'o1'] as const;

  client.setQueryData(pageKey, {
    items: [{ id: 'o1', name: 'Original' }, { id: 'o2', name: 'Second' }],
    pagination: { page: 1, pageSize: 5, totalItems: 2, totalPages: 1 },
  });
  client.setQueryData(infiniteKey, {
    pages: [{ items: [{ id: 'o1', name: 'Original' }], pagination: { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 } }],
    pageParams: [1],
  });
  client.setQueryData(arrayKey, [{ id: 'o1', name: 'Original' }]);
  client.setQueryData(detailKey, { id: 'o1', name: 'Original' });

  const snapshots = await snapshotQueries(client, [scope]);
  patchEntityInCaches<Item>(client, scope, 'o1', (current) => ({ ...current, name: 'Optimistic' }));

  assert.equal((client.getQueryData(pageKey) as { items: Item[] }).items[0].name, 'Optimistic');
  assert.equal((client.getQueryData(infiniteKey) as { pages: Array<{ items: Item[] }> }).pages[0].items[0].name, 'Optimistic');
  assert.equal((client.getQueryData(arrayKey) as Item[])[0].name, 'Optimistic');
  assert.equal((client.getQueryData(detailKey) as Item).name, 'Optimistic');

  rollbackQueries(client, snapshots);

  assert.equal((client.getQueryData(pageKey) as { items: Item[] }).items[0].name, 'Original');
  assert.equal((client.getQueryData(infiniteKey) as { pages: Array<{ items: Item[] }> }).pages[0].items[0].name, 'Original');
  assert.equal((client.getQueryData(arrayKey) as Item[])[0].name, 'Original');
  assert.equal((client.getQueryData(detailKey) as Item).name, 'Original');
});

test('optimistic removeEntityFromCaches removes item and decrements totalItems, then rolls back on failure', async () => {
  const client = new QueryClient();
  const scope = ['session', 1, 'customers'] as const;
  const pageKey = [...scope, 'list', 1] as const;

  client.setQueryData(pageKey, {
    items: [{ id: 'c1', name: 'Asha' }, { id: 'c2', name: 'Meera' }],
    pagination: { page: 1, pageSize: 5, totalItems: 2, totalPages: 1 },
  });

  const snapshots = await snapshotQueries(client, [scope]);
  removeEntityFromCaches<Item>(client, scope, 'c1');

  const afterRemove = client.getQueryData(pageKey) as { items: Item[]; pagination: { totalItems: number } };
  assert.deepEqual(afterRemove.items.map((item) => item.id), ['c2']);
  assert.equal(afterRemove.pagination.totalItems, 1);

  rollbackQueries(client, snapshots);

  const afterRollback = client.getQueryData(pageKey) as { items: Item[]; pagination: { totalItems: number } };
  assert.deepEqual(afterRollback.items.map((item) => item.id), ['c1', 'c2']);
  assert.equal(afterRollback.pagination.totalItems, 2);
});
