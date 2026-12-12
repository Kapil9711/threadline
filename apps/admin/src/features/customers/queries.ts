import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerKeys, overviewKey } from '../../api/keys';
import { requireToken } from '../../api/http';
import type { CustomerInput, ListParams } from '../../api/types';
import { useSession } from '../auth/use-session';
import { authStore } from '../auth/store';
import { createCustomer, listCustomers } from './api';

export function useCustomers(params: ListParams) {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: customerKeys.list(revision, params),
    queryFn: ({ signal }) => listCustomers(requireToken(session?.token), params, signal),
    enabled: session?.account.role === 'admin',
    placeholderData: (previous, query) => query?.queryKey[1] === revision ? keepPreviousData(previous) : undefined,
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
      void client.invalidateQueries({ queryKey: overviewKey(revision) });
    },
  });
}
