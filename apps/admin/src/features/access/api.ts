import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { Client, ClientInput, ClientUpdateInput, Feature, FeatureInput, FeatureUpdateInput, ListParams, Page, RbacRole, RbacRoleInput } from '../../api/types';

export async function listFeatures(token: string, signal: AbortSignal) {
  const { data } = await api.get<{ items: Feature[] }>('/features', { signal, headers: authHeaders(token) });
  return data.items;
}

export async function createFeature(token: string, input: FeatureInput) {
  const { data } = await api.post<Feature>('/features', input, { headers: authHeaders(token) });
  return data;
}

export async function updateFeature(token: string, id: string, input: FeatureUpdateInput) {
  const { data } = await api.patch<Feature>(`/features/${encodeURIComponent(id)}`, input, { headers: authHeaders(token) });
  return data;
}

export async function deleteFeature(token: string, id: string) {
  await api.delete(`/features/${encodeURIComponent(id)}`, { headers: authHeaders(token) });
}

export async function listRoles(token: string, signal: AbortSignal) {
  const { data } = await api.get<{ items: RbacRole[] }>('/roles', { signal, headers: authHeaders(token) });
  return data.items;
}

export async function createRole(token: string, input: RbacRoleInput) {
  const { data } = await api.post<RbacRole>('/roles', input, { headers: authHeaders(token) });
  return data;
}

export async function updateRole(token: string, id: string, input: Partial<RbacRoleInput>) {
  const { data } = await api.patch<RbacRole>(`/roles/${encodeURIComponent(id)}`, input, { headers: authHeaders(token) });
  return data;
}

export async function deleteRole(token: string, id: string) {
  await api.delete(`/roles/${encodeURIComponent(id)}`, { headers: authHeaders(token) });
}

export async function listClients(token: string, params: ListParams, signal: AbortSignal) {
  const { data } = await api.get<Page<Client>>('/clients', { params, signal, headers: authHeaders(token) });
  return data;
}

export async function createClient(token: string, input: ClientInput) {
  const { data } = await api.post<Client>('/clients', input, { headers: authHeaders(token) });
  return data;
}

export async function updateClient(token: string, id: string, input: ClientUpdateInput) {
  const { data } = await api.patch<Client>(`/clients/${encodeURIComponent(id)}`, input, { headers: authHeaders(token) });
  return data;
}

export async function deleteClient(token: string, id: string) {
  await api.delete(`/clients/${encodeURIComponent(id)}`, { headers: authHeaders(token) });
}
