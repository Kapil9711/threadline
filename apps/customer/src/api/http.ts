import axios, { AxiosError } from 'axios';
import type { ApiErrorPayload } from './types';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:4000/api/v1';
export const CLIENT_ID = process.env.EXPO_PUBLIC_CLIENT_ID?.trim() || '';

export class AppError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(code: string, message: string, status?: number) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorPayload | undefined;
    const code = data?.error?.code ?? (error.code === 'ECONNABORTED' ? 'TIMEOUT' : 'NETWORK_ERROR');
    const message =
      data?.error?.message ??
      (error.response ? 'Request failed. Please try again.' : 'Unable to reach Sunrise Tailors server. Check your connection.');
    return new AppError(code, message, error.response?.status);
  }
  return new AppError('UNKNOWN_ERROR', error instanceof Error ? error.message : 'Something went wrong.');
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}
