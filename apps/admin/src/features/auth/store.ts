import { createStore } from 'zustand/vanilla';
import type { Session } from '../../api/types';

type AuthState = {
  session: Session | null;
  revision: number;
  expired: boolean;
  beginSession: (session: Session) => void;
  endSession: (token?: string, expired?: boolean) => void;
};

export function createAuthStore() {
  return createStore<AuthState>((set) => ({
    session: null,
    revision: 0,
    expired: false,
    beginSession: (session) => set((state) => ({ session, revision: state.revision + 1, expired: false })),
    endSession: (token, expired = false) => set((state) =>
      !state.session || (token !== undefined && token !== state.session.token)
        ? state
        : { session: null, revision: state.revision + 1, expired },
    ),
  }));
}

export const authStore = createAuthStore();
