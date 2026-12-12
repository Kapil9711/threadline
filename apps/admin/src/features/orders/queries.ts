import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderKeys, overviewKey } from '../../api/keys';
import { requireToken } from '../../api/http';
import type { OrderInput, OrderParams, OrderStatus } from '../../api/types';
import { authStore } from '../auth/store';
import { useSession } from '../auth/use-session';
import { createOrder, getOrder, listOrders, updateOrderStatus } from './api';

export function useOrders(params: OrderParams) {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: orderKeys.list(revision, params),
    queryFn: ({ signal }) => listOrders(requireToken(session?.token), params, signal),
    enabled: !!session,
    placeholderData: (previous, query) => query?.queryKey[1] === revision ? keepPreviousData(previous) : undefined,
  });
}

export function useOrder(id: string) {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: orderKeys.detail(revision, id),
    queryFn: ({ signal }) => getOrder(requireToken(session?.token), id, signal),
    enabled: !!session && !!id,
  });
}

function useOrderChanges() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return {
    token: session?.token,
    mutationKey: orderKeys.all(revision),
    refresh: () => {
      if (authStore.getState().revision !== revision) return;
      void client.invalidateQueries({ queryKey: orderKeys.all(revision) });
      void client.invalidateQueries({ queryKey: overviewKey(revision) });
    },
  };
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
  const { token, mutationKey, refresh } = useOrderChanges();
  return useMutation({
    mutationKey,
    gcTime: 0,
    mutationFn: (status: OrderStatus) => updateOrderStatus(requireToken(token), id, status),
    onSuccess: refresh,
  });
}
