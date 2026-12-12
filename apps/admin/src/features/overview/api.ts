import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { Overview } from '../../api/types';

export async function getOverview(token: string, signal: AbortSignal) {
  const { data } = await api.get<Overview>('/overview', { signal, headers: authHeaders(token) });
  return data;
}
