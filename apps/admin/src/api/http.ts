import axios from 'axios';

type Field = { field: string; message: string };

export class ApiError extends Error {
  readonly status: number | undefined;
  readonly code: string;
  readonly fields: Field[];

  constructor(status: number | undefined, code: string, fields: Field[] = []) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function createHttpClient(baseURL: string, onUnauthorized: (token: string) => void) {
  const client = axios.create({
    baseURL,
    allowAbsoluteUrls: false,
    timeout: 10000,
    headers: { Accept: 'application/json' },
  });
  client.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isCancel(error)) throw error;
    if (!axios.isAxiosError<unknown>(error)) throw error;
    const status = error.response?.status;
    const auth = error.config?.headers.get('Authorization');
    if (status === 401 && typeof auth === 'string' && auth.startsWith('Bearer ')) {
      onUnauthorized(auth.slice('Bearer '.length));
    }
    const data = error.response?.data;
    const payload = typeof data === 'object' && data !== null && 'error' in data ? data.error : undefined;
    const code = typeof payload === 'object' && payload !== null && 'code' in payload && typeof payload.code === 'string'
      ? payload.code : status ? 'UNKNOWN_ERROR' : 'NETWORK_ERROR';
    const fields = typeof payload === 'object' && payload !== null && 'fields' in payload && Array.isArray(payload.fields)
      ? payload.fields.filter((field): field is Field => typeof field?.field === 'string' && typeof field?.message === 'string') : [];
    throw new ApiError(status, code, fields);
  });
  return client;
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function requireToken(token: string | undefined) {
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED');
  return token;
}

export function apiBaseUrl(override: string | undefined, fallback: string) {
  const url = (override?.trim() || fallback).replace(/\/+$/, '');
  return url.endsWith('/api/v1') ? url : `${url}/api/v1`;
}
