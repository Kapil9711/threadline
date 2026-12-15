import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { patchEntityInCaches, removeEntityFromCaches, rollbackQueries, snapshotQueries } from '../../api/optimistic';
import { requireToken } from '../../api/http';
import { clientKeys, customerKeys, featureKeys, orderKeys, overviewKeys, roleKeys } from '../../api/keys';
import type { Client, ClientInput, ClientUpdateInput, Feature, FeatureInput, FeatureUpdateInput, ListParams, PermissionAction, RbacRole, RbacRoleInput, RolePermission } from '../../api/types';
import { authStore } from '../auth/session';
import { useSession } from '../auth/use-session';
import { createClient, createFeature, createRole, deleteClient, deleteFeature, deleteRole, listClients, listFeatures, listRoles, updateClient, updateFeature, updateRole } from './api';
import { activeClientStore, hasPermission } from './store';

export function usePermissions() {
  const { session } = useSession();
  const activeClient = useStore(activeClientStore, (state) => state.client);
  const activePermissions = useStore(activeClientStore, (state) => state.permissions);
  const client = useQueryClient();
  const { revision } = useSession();

  function invalidateShopData() {
    void client.invalidateQueries({ queryKey: orderKeys.all(revision) });
    void client.invalidateQueries({ queryKey: customerKeys.all(revision) });
    void client.invalidateQueries({ queryKey: overviewKeys.all(revision) });
  }

  return {
    isAdmin: session?.account.role === 'admin',
    activeClient,
    can: (featureKey: string, action: PermissionAction) =>
      hasPermission(session?.account, activePermissions, featureKey, action),
    selectClient: (selected: Client, permissions: RolePermission[]) => {
      const sameClient = activeClientStore.getState().client?.id === selected.id;
      activeClientStore.getState().selectClient(selected, permissions);
      if (sameClient) invalidateShopData();
    },
    clearClient: () => {
      activeClientStore.getState().clearClient();
      invalidateShopData();
    },
  };
}

export function useInfiniteClients(q: string, enabled = true) {
  const { session, revision } = useSession();
  return useInfiniteQuery({
    queryKey: [...clientKeys.all(revision), 'infinite', q] as const,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => listClients(requireToken(session?.token), { page: pageParam, pageSize: 12, q }, signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages ? lastPage.pagination.page + 1 : undefined,
    enabled: enabled && session?.account.role === 'admin',
  });
}

export function useFeatures() {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: featureKeys.all(revision),
    queryFn: ({ signal }) => listFeatures(requireToken(session?.token), signal),
    enabled: !!session,
  });
}

export function useCreateFeature() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: featureKeys.all(revision),
    gcTime: 0,
    mutationFn: (input: FeatureInput) => createFeature(requireToken(session?.token), input),
    onSuccess: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: featureKeys.all(revision) });
    },
  });
}

export function useUpdateFeature() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: featureKeys.all(revision),
    gcTime: 0,
    mutationFn: ({ id, input }: { id: string; input: FeatureUpdateInput }) =>
      updateFeature(requireToken(session?.token), id, input),
    onMutate: async ({ id, input }) => {
      const snapshots = await snapshotQueries(client, [featureKeys.all(revision)]);
      patchEntityInCaches<Feature>(client, featureKeys.all(revision), id, (current) => ({ ...current, ...input }));
      return { snapshots };
    },
    onError: (_error, _vars, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: featureKeys.all(revision) });
    },
  });
}

export function useDeleteFeature() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: featureKeys.all(revision),
    gcTime: 0,
    mutationFn: (id: string) => deleteFeature(requireToken(session?.token), id),
    onMutate: async (id) => {
      const snapshots = await snapshotQueries(client, [featureKeys.all(revision)]);
      removeEntityFromCaches<Feature>(client, featureKeys.all(revision), id);
      return { snapshots };
    },
    onError: (_error, _id, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: featureKeys.all(revision) });
    },
  });
}

export function useRoles() {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: roleKeys.all(revision),
    queryFn: ({ signal }) => listRoles(requireToken(session?.token), signal),
    enabled: session?.account.role === 'admin',
  });
}

export function useCreateRole() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: roleKeys.all(revision),
    gcTime: 0,
    mutationFn: (input: RbacRoleInput) => createRole(requireToken(session?.token), input),
    onSuccess: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: roleKeys.all(revision) });
    },
  });
}

export function useUpdateRole() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: roleKeys.all(revision),
    gcTime: 0,
    mutationFn: ({ id, input }: { id: string; input: Partial<RbacRoleInput> }) => updateRole(requireToken(session?.token), id, input),
    onMutate: async ({ id, input }) => {
      const snapshots = await snapshotQueries(client, [roleKeys.all(revision)]);
      const previousActive = activeClientStore.getState();
      patchEntityInCaches<RbacRole>(client, roleKeys.all(revision), id, (current) => ({ ...current, ...input }));
      if (previousActive.client?.roleId === id && input.permissions) {
        activeClientStore.getState().selectClient(previousActive.client, input.permissions);
      }
      return {
        snapshots,
        previousClient: previousActive.client,
        previousPermissions: previousActive.permissions,
      };
    },
    onError: (_error, _vars, context) => {
      rollbackQueries(client, context?.snapshots);
      if (context?.previousClient && context.previousPermissions) {
        activeClientStore.getState().selectClient(context.previousClient, context.previousPermissions);
      }
    },
    onSuccess: (updatedRole) => {
      if (authStore.getState().revision === revision) {
        const active = activeClientStore.getState().client;
        if (active && active.roleId === updatedRole.id) {
          activeClientStore.getState().selectClient(active, updatedRole.permissions);
        }
      }
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) {
        void client.invalidateQueries({ queryKey: roleKeys.all(revision) });
        void client.invalidateQueries({ queryKey: clientKeys.all(revision) });
      }
    },
  });
}

export function useDeleteRole() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: roleKeys.all(revision),
    gcTime: 0,
    mutationFn: (id: string) => deleteRole(requireToken(session?.token), id),
    onMutate: async (id) => {
      const snapshots = await snapshotQueries(client, [roleKeys.all(revision)]);
      removeEntityFromCaches<RbacRole>(client, roleKeys.all(revision), id);
      return { snapshots };
    },
    onError: (_error, _id, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: roleKeys.all(revision) });
    },
  });
}

export function useClients(params: ListParams, enabled = true) {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: clientKeys.list(revision, params),
    queryFn: ({ signal }) => listClients(requireToken(session?.token), params, signal),
    enabled: session?.account.role === 'admin' && enabled,
    placeholderData: (previous, query) => query?.queryKey[1] === revision ? keepPreviousData(previous) : undefined,
  });
}

export function useCreateClient() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: clientKeys.all(revision),
    gcTime: 0,
    mutationFn: (input: ClientInput) => createClient(requireToken(session?.token), input),
    onSuccess: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: clientKeys.all(revision) });
    },
  });
}

export function useUpdateClient() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: clientKeys.all(revision),
    gcTime: 0,
    mutationFn: ({ id, input }: { id: string; input: ClientUpdateInput }) =>
      updateClient(requireToken(session?.token), id, input),
    onMutate: async ({ id, input }) => {
      const snapshots = await snapshotQueries(client, [clientKeys.all(revision)]);
      patchEntityInCaches<Client>(client, clientKeys.all(revision), id, (current) => ({ ...current, ...input }));
      return { snapshots };
    },
    onError: (_error, _vars, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: clientKeys.all(revision) });
    },
  });
}

export function useDeleteClient() {
  const { session, revision } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationKey: clientKeys.all(revision),
    gcTime: 0,
    mutationFn: (id: string) => deleteClient(requireToken(session?.token), id),
    onMutate: async (id) => {
      const snapshots = await snapshotQueries(client, [clientKeys.all(revision)]);
      removeEntityFromCaches<Client>(client, clientKeys.all(revision), id);
      return { snapshots };
    },
    onError: (_error, _id, context) => {
      rollbackQueries(client, context?.snapshots);
    },
    onSettled: () => {
      if (authStore.getState().revision === revision) void client.invalidateQueries({ queryKey: clientKeys.all(revision) });
    },
  });
}
