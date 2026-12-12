import { api } from '../../api/client';
import { authHeaders } from '../../api/http';
import type { Role, Session } from '../../api/types';

export type Credentials = { email: string; password: string; role: Role };

export async function signIn(input: Credentials, signal: AbortSignal) {
  const { data } = await api.post<Session>('/auth/login', input, { signal });
  return data;
}

export async function signOut(token: string) {
  await api.post('/auth/logout', undefined, { headers: authHeaders(token) });
}
