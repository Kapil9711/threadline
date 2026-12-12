import { Platform } from 'react-native';
import { authStore } from '../features/auth/store';
import { apiBaseUrl, createHttpClient } from './http';

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://127.0.0.1:4000';
const baseURL = apiBaseUrl(process.env.EXPO_PUBLIC_API_URL, fallback);

export const api = createHttpClient(baseURL, (token) => authStore.getState().endSession(token, true));
