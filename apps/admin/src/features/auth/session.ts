import { Platform } from 'react-native';
import { createAuthStore, type SessionStorage } from './store';

const sessionKey = 'threadline.session';

const webStorage: SessionStorage = {
  async read() {
    return typeof window === 'undefined' ? null : window.sessionStorage.getItem(sessionKey);
  },
  async write(value) {
    if (value === null) window.sessionStorage.removeItem(sessionKey);
    else window.sessionStorage.setItem(sessionKey, value);
  },
};

const nativeStorage: SessionStorage = {
  async read() {
    const { getItemAsync } = await import('expo-secure-store');
    return getItemAsync(sessionKey);
  },
  async write(value) {
    const store = await import('expo-secure-store');
    if (value === null) await store.deleteItemAsync(sessionKey);
    else await store.setItemAsync(sessionKey, value, { keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
};

export const authStore = createAuthStore(Platform.OS === 'web' ? webStorage : nativeStorage);
