import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';
import type { Page } from './types';

export type QuerySnapshot = readonly [QueryKey, unknown];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPage<T>(value: unknown): value is Page<T> {
  return isRecord(value) && Array.isArray(value.items) && isRecord(value.pagination);
}

function isInfinitePage<T>(value: unknown): value is InfiniteData<Page<T>> {
  return isRecord(value) && Array.isArray(value.pages) && Array.isArray(value.pageParams);
}

function isItemsList<T>(value: unknown): value is { items: T[] } {
  return isRecord(value) && Array.isArray(value.items) && !('pagination' in value);
}

/**
 * Cancels in-flight queries for the provided scopes and captures snapshots for rollback.
 */
export async function snapshotQueries(client: QueryClient, scopes: readonly QueryKey[]): Promise<QuerySnapshot[]> {
  const snapshots: QuerySnapshot[] = [];
  for (const queryKey of scopes) {
    await client.cancelQueries({ queryKey });
    for (const entry of client.getQueriesData({ queryKey })) {
      snapshots.push(entry);
    }
  }
  return snapshots;
}

/**
 * Restores query cache entries from snapshots captured before an optimistic mutation.
 */
export function rollbackQueries(client: QueryClient, snapshots: readonly QuerySnapshot[] | undefined): void {
  if (!snapshots) return;
  for (const [queryKey, data] of snapshots) {
    client.setQueryData(queryKey, data);
  }
}

/**
 * Optimistically patches an entity by `id` across single-entity, paginated, infinite, and array-wrapped caches.
 */
export function patchEntityInCaches<T extends { id: string }>(
  client: QueryClient,
  scopeKey: QueryKey,
  id: string,
  updater: (current: T) => T | null,
): void {
  const entries = client.getQueriesData({ queryKey: scopeKey });
  for (const [queryKey, data] of entries) {
    if (isInfinitePage<T>(data)) {
      client.setQueryData<InfiniteData<Page<T>>>(queryKey, {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.flatMap((item) => {
            if (item.id !== id) return [item];
            const next = updater(item);
            return next ? [next] : [];
          }),
        })),
      });
    } else if (isPage<T>(data)) {
      client.setQueryData<Page<T>>(queryKey, {
        ...data,
        items: data.items.flatMap((item) => {
          if (item.id !== id) return [item];
          const next = updater(item);
          return next ? [next] : [];
        }),
      });
    } else if (Array.isArray(data)) {
      client.setQueryData<T[]>(
        queryKey,
        (data as T[]).flatMap((item) => {
          if (item.id !== id) return [item];
          const next = updater(item);
          return next ? [next] : [];
        }),
      );
    } else if (isItemsList<T>(data)) {
      client.setQueryData<{ items: T[] }>(queryKey, {
        ...data,
        items: data.items.flatMap((item) => {
          if (item.id !== id) return [item];
          const next = updater(item);
          return next ? [next] : [];
        }),
      });
    } else if (isRecord(data) && data.id === id) {
      const next = updater(data as unknown as T);
      if (next) client.setQueryData(queryKey, next);
    }
  }
}

/**
 * Optimistically removes an entity by `id` from paginated, infinite, and array-wrapped caches.
 */
export function removeEntityFromCaches<T extends { id: string }>(
  client: QueryClient,
  scopeKey: QueryKey,
  id: string,
): void {
  const entries = client.getQueriesData({ queryKey: scopeKey });
  for (const [queryKey, data] of entries) {
    if (isInfinitePage<T>(data)) {
      let removed = 0;
      const pages = data.pages.map((page) => {
        const filtered = page.items.filter((item) => item.id !== id);
        removed += page.items.length - filtered.length;
        return { ...page, items: filtered };
      });
      if (removed > 0) {
        client.setQueryData<InfiniteData<Page<T>>>(queryKey, {
          ...data,
          pages: pages.map((page, index) =>
            index === 0
              ? { ...page, pagination: { ...page.pagination, totalItems: Math.max(0, page.pagination.totalItems - removed) } }
              : page,
          ),
        });
      }
    } else if (isPage<T>(data)) {
      const filtered = data.items.filter((item) => item.id !== id);
      if (filtered.length !== data.items.length) {
        const removed = data.items.length - filtered.length;
        client.setQueryData<Page<T>>(queryKey, {
          ...data,
          items: filtered,
          pagination: {
            ...data.pagination,
            totalItems: Math.max(0, data.pagination.totalItems - removed),
          },
        });
      }
    } else if (Array.isArray(data)) {
      const filtered = (data as T[]).filter((item) => item.id !== id);
      if (filtered.length !== data.length) {
        client.setQueryData<T[]>(queryKey, filtered);
      }
    } else if (isItemsList<T>(data)) {
      const filtered = data.items.filter((item) => item.id !== id);
      if (filtered.length !== data.items.length) {
        client.setQueryData<{ items: T[] }>(queryKey, { ...data, items: filtered });
      }
    }
  }
}
