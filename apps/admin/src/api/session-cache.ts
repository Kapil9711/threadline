import type { QueryClient } from '@tanstack/react-query';
import type { createAuthStore } from '../features/auth/store';

export function bindSessionCache(client: QueryClient, store: ReturnType<typeof createAuthStore>, resetFeatures: () => void) {
  return store.subscribe((state, previous) => {
    if (state.revision === previous.revision) return;
    const scope = { queryKey: ['session', previous.revision] };
    void client.cancelQueries(scope);
    client.removeQueries(scope);
    const mutations = client.getMutationCache();
    for (const mutation of mutations.findAll({ mutationKey: scope.queryKey })) mutations.remove(mutation);
    resetFeatures();
  });
}
