import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { patchEntityInCaches, rollbackQueries, snapshotQueries } from '../../api/optimistic';
import { orderKeys, overviewKeys } from '../../api/keys';
import { requireToken } from '../../api/http';
import type { Order, OrderInput, OrderParams, OrderStatus, OrderUpdateInput, Overview } from '../../api/types';
import { authStore } from '../auth/session';
import { useSession } from '../auth/use-session';
import { createOrder, getOrder, listOrders, updateOrder, updateOrderStatus } from './api';
import { activeClientStore } from '../access/store';

export function useOrders(params: OrderParams) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useQuery({
    queryKey: orderKeys.list(revision, params, clientId),
    queryFn: ({ signal }) => listOrders(requireToken(session?.token), params, signal),
    enabled: !!session && (session.account.role !== 'admin' || !!clientId),
    refetchOnMount: 'always',
    placeholderData: (previous, query) => query?.queryKey[1] === revision ? keepPreviousData(previous) : undefined,
  });
}

export function useInfiniteOrders(params: Omit<OrderParams, 'page'>, enabled = true) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useInfiniteQuery({
    queryKey: [...orderKeys.scope(revision, clientId), 'infinite', params] as const,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => listOrders(requireToken(session?.token), { ...params, page: pageParam }, signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages ? lastPage.pagination.page + 1 : undefined,
    enabled: enabled && !!session && (session.account.role !== 'admin' || !!clientId),
    refetchOnMount: 'always',
  });
}

export function useOrder(id: string) {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useQuery({
    queryKey: orderKeys.detail(revision, id, clientId),
    queryFn: ({ signal }) => getOrder(requireToken(session?.token), id, signal),
    enabled: !!session && !!id && (session.account.role !== 'admin' || !!clientId),
  });
}

function useOrderChanges() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return {
    token: session?.token,
    revision,
    client,
    mutationKey: orderKeys.all(revision),
    refresh: () => {
      if (authStore.getState().revision !== revision) return;
      void client.invalidateQueries({ queryKey: orderKeys.all(revision), refetchType: 'all' });
      void client.invalidateQueries({ queryKey: overviewKeys.all(revision), refetchType: 'all' });
    },
  };
}

function patchOverviewOrder(client: ReturnType<typeof useQueryClient>, revision: number, id: string, patch: Partial<Order>) {
  for (const [key, data] of client.getQueriesData<Overview>({ queryKey: overviewKeys.all(revision) })) {
    if (!data) continue;
    const nextUpcoming = data.upcomingOrders.flatMap((item) => {
      if (item.id !== id) return [item];
      const updated = { ...item, ...patch };
      return updated.status === 'collected' || updated.status === 'cancelled' ? [] : [updated];
    });
    client.setQueryData<Overview>(key, { ...data, upcomingOrders: nextUpcoming });
  }
}

export function useCreateOrder() {
  const { token, mutationKey, refresh } = useOrderChanges();
  return useMutation({
    mutationKey,
    gcTime: 0,
    mutationFn: ({ input, key }: { input: OrderInput; key: string }) => createOrder(requireToken(token), input, key),
    onSuccess: refresh,
  });
}

export function useAdvanceOrder(id: string) {
  const { token, revision, client, mutationKey, refresh } = useOrderChanges();
  return useMutation({
    mutationKey,
    gcTime: 0,
    mutationFn: (status: OrderStatus) => updateOrderStatus(requireToken(token), id, status),
    onMutate: async (status) => {
      const snapshots = await snapshotQueries(client, [orderKeys.all(revision), overviewKeys.all(revision)]);
      patchEntityInCaches<Order>(client, orderKeys.all(revision), id, (current) => ({ ...current, status }));
      patchOverviewOrder(client, revision, id, { status });
      return { snapshots };
    },
    onError: (_error, _status, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: refresh,
  });
}

export function useUpdateOrder(id: string) {
  const { token, revision, client, mutationKey, refresh } = useOrderChanges();
  return useMutation({
    mutationKey,
    gcTime: 0,
    mutationFn: (input: OrderUpdateInput) => updateOrder(requireToken(token), id, input),
    onMutate: async (input) => {
      const snapshots = await snapshotQueries(client, [orderKeys.all(revision), overviewKeys.all(revision)]);
      patchEntityInCaches<Order>(client, orderKeys.all(revision), id, (current) => ({ ...current, ...input }));
      patchOverviewOrder(client, revision, id, input);
      return { snapshots };
    },
    onError: (_error, _input, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: refresh,
  });
}
