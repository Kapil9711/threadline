import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { getCustomerProfile, logoutCustomer } from '../../api/customerApi';
import type { Customer, CustomerSession } from '../../api/types';

const STORAGE_KEY = 'sunrise_tailors_customer_session_v1';

async function readStoredSession(): Promise<CustomerSession | null> {
  if (Platform.OS === 'web') return null;
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerSession;
    if (!parsed?.token || !parsed?.customer?.id) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeStoredSession(session: CustomerSession | null): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (session) {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
    } else {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    }
  } catch {
    // Ignore secure store failures
  }
}

type AuthState = {
  ready: boolean;
  session: CustomerSession | null;
  restore: () => Promise<void>;
  signIn: (session: CustomerSession) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateCustomer: (customer: Customer) => Promise<void>;
};

export const useCustomerAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  restore: async () => {
    const session = await readStoredSession();
    set({ session, ready: true });
  },
  signIn: async (session) => {
    set({ session, ready: true });
    await writeStoredSession(session);
  },
  signOut: async () => {
    const current = get().session;
    set({ session: null, ready: true });
    await writeStoredSession(null);
    if (current?.token) {
      await logoutCustomer(current.token);
    }
  },
  refreshProfile: async () => {
    const current = get().session;
    if (!current?.token) return;
    try {
      const profile = await getCustomerProfile(current.token);
      const next: CustomerSession = {
        ...current,
        customer: profile.customer,
        shopName: profile.shopName,
      };
      set({ session: next });
      await writeStoredSession(next);
    } catch {
      // Keep cached session if offline
    }
  },
  updateCustomer: async (customer) => {
    const current = get().session;
    if (!current) return;
    const next = { ...current, customer };
    set({ session: next });
    await writeStoredSession(next);
  },
}));
