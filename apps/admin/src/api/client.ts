import { Platform } from 'react-native';
import { activeClientStore } from '../features/access/store';
import { authStore } from '../features/auth/session';
import { apiBaseUrl, createHttpClient } from './http';

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://127.0.0.1:4000';
const baseURL = apiBaseUrl(process.env.EXPO_PUBLIC_API_URL, fallback);

export const api = createHttpClient(baseURL, (token) => { void authStore.getState().endSession(token, true); });

api.interceptors.request.use((config) => {
  const clientId = activeClientStore.getState().client?.id;
  if (clientId) config.headers.set('X-Act-As-Client', clientId);
  return config;
});
