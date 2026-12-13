import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { signIn, signOut, type Credentials } from './api';
import { authStore } from './session';

export function useSignIn() {
  const pending = useRef<{ input: Credentials; controller: AbortController } | null>(null);
  useEffect(() => () => pending.current?.controller.abort(), []);
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const attempt = pending.current;
      if (!attempt) return;
      try {
        const session = await signIn(attempt.input, attempt.controller.signal);
        if (!attempt.controller.signal.aborted) await authStore.getState().beginSession(session);
      } finally {
        if (pending.current === attempt) pending.current = null;
      }
    },
  });
  function submit(input: Credentials) {
    if (pending.current || mutation.isPending) return;
    pending.current = { input, controller: new AbortController() };
    mutation.mutate();
  }
  return { submit, reset: mutation.reset, error: mutation.error, isPending: mutation.isPending };
}

export function useSignOut() {
  return () => {
    const { session, endSession } = authStore.getState();
    if (!session) return;
    void endSession(session.token);
    // Local access ends immediately. The server token expires independently if revocation cannot reach it.
    void signOut(session.token).catch(() => undefined);
  };
}
