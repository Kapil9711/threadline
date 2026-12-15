import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { patchEntityInCaches, removeEntityFromCaches, rollbackQueries, snapshotQueries } from '../../api/optimistic';
import { customerKeys, overviewKeys } from '../../api/keys';
import { requireToken } from '../../api/http';
import type { Customer, CustomerInput, CustomerListParams } from '../../api/types';
import { useSession } from '../auth/use-session';
import { authStore } from '../auth/session';
import { createCustomer, deleteCustomer, getNextCustomerSrno, listCustomers, updateCustomer } from './api';
import { activeClientStore } from '../access/store';

export function useCustomers(params: CustomerListParams) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useQuery({
    queryKey: customerKeys.list(revision, params, clientId),
    queryFn: ({ signal }) => listCustomers(requireToken(session?.token), params, signal),
    enabled: !!session && (session.account.role !== 'admin' || !!clientId),
    placeholderData: (previous, query) => query?.queryKey[1] === revision ? keepPreviousData(previous) : undefined,
  });
}

export function useInfiniteCustomers(q: string, enabled = true, verified?: boolean) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useInfiniteQuery({
    queryKey: [...customerKeys.scope(revision, clientId), 'infinite', q, verified ?? 'all'] as const,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => listCustomers(requireToken(session?.token), { page: pageParam, pageSize: 12, q, verified }, signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages ? lastPage.pagination.page + 1 : undefined,
    enabled: enabled && !!session && (session.account.role !== 'admin' || !!clientId),
  });
}

export function useNextCustomerSrno(enabled = true) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useQuery({
    queryKey: customerKeys.nextSrno(revision, clientId),
    queryFn: ({ signal }) => getNextCustomerSrno(requireToken(session?.token), signal),
    enabled: enabled && !!session && (session.account.role !== 'admin' || !!clientId),
  });
}

export function useCreateCustomer() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: customerKeys.all(revision),
    gcTime: 0,
    mutationFn: ({ input, key }: { input: CustomerInput; key: string }) => createCustomer(requireToken(session?.token), input, key),
    onSuccess: () => {
      if (authStore.getState().revision !== revision) return;
      void client.invalidateQueries({ queryKey: customerKeys.all(revision) });
      void client.invalidateQueries({ queryKey: overviewKeys.all(revision) });
    },
  });
}

export function useUpdateCustomer() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: customerKeys.all(revision),
    gcTime: 0,
    mutationFn: ({ id, input }: { id: string; input: CustomerInput }) => updateCustomer(requireToken(session?.token), id, input),
    onMutate: async ({ id, input }) => {
      const snapshots = await snapshotQueries(client, [customerKeys.all(revision), overviewKeys.all(revision)]);
      patchEntityInCaches<Customer>(client, customerKeys.all(revision), id, (current) => ({ ...current, ...input }));
      // If verifying a customer, immediately remove them from pending-approval (`verified=false`) caches.
      if (input.verified === true) {
        for (const [key] of client.getQueriesData({ queryKey: customerKeys.all(revision) })) {
          if (key[key.length - 1] === false) {
            removeEntityFromCaches<Customer>(client, key, id);
          }
        }
      }
      return { snapshots };
    },
    onError: (_error, _vars, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision !== revision) return;
      void client.invalidateQueries({ queryKey: customerKeys.all(revision) });
      void client.invalidateQueries({ queryKey: overviewKeys.all(revision) });
    },
  });
}

export function useDeleteCustomer() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: customerKeys.all(revision),
    gcTime: 0,
    mutationFn: (id: string) => deleteCustomer(requireToken(session?.token), id),
    onMutate: async (id) => {
      const snapshots = await snapshotQueries(client, [customerKeys.all(revision), overviewKeys.all(revision)]);
      removeEntityFromCaches<Customer>(client, customerKeys.all(revision), id);
      return { snapshots };
    },
    onError: (_error, _id, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision !== revision) return;
      void client.invalidateQueries({ queryKey: customerKeys.all(revision) });
      void client.invalidateQueries({ queryKey: overviewKeys.all(revision) });
    },
  });
}
