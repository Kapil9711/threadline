import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { useStore } from 'zustand';
import { activeClientStore } from '../features/access/store';
import { customerFilters } from '../features/customers/store';
import { orderCustomerSelection, orderFilters } from '../features/orders/store';
import { authStore } from '../features/auth/session';
import { ApiError } from './http';
import { bindSessionCache } from './session-cache';

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15000,
        refetchOnMount: 'always',
        refetchOnReconnect: true,
        networkMode: 'always',
        retry: (failure, error) => failure < 1 && error instanceof ApiError && (error.status === undefined || error.status >= 500),
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}

export function ApiQueryProvider({ children }: PropsWithChildren) {
  const [queryClient] = useState(makeClient);
  useEffect(() => bindSessionCache(queryClient, authStore, () => {
    customerFilters.getState().reset();
    orderFilters.getState().reset();
    orderCustomerSelection.setState({ customer: undefined });
    activeClientStore.getState().clearClient();
  }), [queryClient]);

  const session = useStore(authStore, (state) => state.session);
  useEffect(() => {
    if (!session) return;
    const maxTimeoutMs = 0x7fffffff; // Clamp setTimeout below 2^31-1 ms so 30-day sessions do not overflow immediately.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expires = () => { void authStore.getState().endSession(session.token, true); };
    const schedule = () => {
      const remaining = Math.max(0, Date.parse(session.expiresAt) - Date.now());
      if (remaining === 0) {
        expires();
        return;
      }
      timer = setTimeout(() => {
        if (Date.parse(session.expiresAt) <= Date.now()) expires();
        else schedule();
      }, Math.min(remaining, maxTimeoutMs));
    };
    schedule();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.parse(session.expiresAt) <= Date.now()) expires();
    });
    return () => {
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [session]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => { subscription.remove(); focusManager.setFocused(undefined); };
  }, []);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

