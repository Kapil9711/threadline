import { createStore } from 'zustand/vanilla';
import type { Session } from '../../api/types';

export type SessionStorage = {
  read: () => Promise<string | null>;
  write: (value: string | null) => Promise<void>;
};

type AuthState = {
  session: Session | null;
  revision: number;
  expired: boolean;
  ready: boolean;
  restoreSession: () => Promise<void>;
  beginSession: (session: Session) => Promise<void>;
  endSession: (token?: string, expired?: boolean) => Promise<void>;
};

function parseSession(value: string | null): Session | null {
  if (!value) return null;
  try {
    const session: Partial<Session> | null = JSON.parse(value);
    const account = session?.account;
    if (session && typeof session.token === 'string' && session.token && session.tokenType === 'Bearer'
      && typeof session.expiresAt === 'string' && Number.isFinite(Date.parse(session.expiresAt))
      && account && typeof account.id === 'string' && typeof account.email === 'string'
      && (account.role === 'admin' || account.role === 'client')
      && (account.customerId === null || typeof account.customerId === 'string')) {
      return {
        token: session.token, tokenType: session.tokenType, expiresAt: session.expiresAt,
        account: {
          id: account.id, email: account.email, role: account.role, customerId: account.customerId,
          ...(account.rbacRoleId === undefined ? {} : { rbacRoleId: account.rbacRoleId }),
          ...(account.rbacRoleName === undefined ? {} : { rbacRoleName: account.rbacRoleName }),
          ...(account.clientId === undefined ? {} : { clientId: account.clientId }),
          ...(account.permissions === undefined ? {} : { permissions: account.permissions }),
        },
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function createAuthStore(storage?: SessionStorage, now = Date.now) {
  let pendingWrite = Promise.resolve();
  let restoring: Promise<void> | undefined;

  function persist(session: Session | null) {
    if (storage) {
      pendingWrite = pendingWrite.then(() => storage.write(session ? JSON.stringify(session) : null)).catch(() => undefined);
    }
    return pendingWrite;
  }

  return createStore<AuthState>((set, get) => ({
    session: null,
    revision: 0,
    expired: false,
    ready: !storage,
    restoreSession: () => {
      if (!storage || get().ready) return Promise.resolve();
      return restoring ??= Promise.resolve().then(() => storage.read()).then((value) => {
        // An explicit sign-in or sign-out during startup takes precedence over saved state.
        if (get().ready) return;
        const session = parseSession(value);
        const expired = !!session && Date.parse(session.expiresAt) <= now();
        if (value !== null && (!session || expired)) void persist(null);
        set((state) => ({
          ready: true, session: expired ? null : session, expired,
          revision: session && !expired ? state.revision + 1 : state.revision,
        }));
      }).catch(() => set({ ready: true }));
    },
    beginSession: (session) => {
      const saved = persist(session);
      set((state) => ({ ready: true, session, revision: state.revision + 1, expired: false }));
      return saved;
    },
    endSession: (token, expired = false) => {
      const { session, ready, revision } = get();
      if (token !== undefined && token !== session?.token) return Promise.resolve();
      if (!session && ready) return Promise.resolve();
      const cleared = persist(null);
      set({ ready: true, session: null, revision: revision + 1, expired });
      return cleared;
    },
  }));
}
