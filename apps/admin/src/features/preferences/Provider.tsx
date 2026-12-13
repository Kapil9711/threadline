import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import { translate, type MessageKey } from './messages';
import { createPreferencesStore } from './store';

const preferencesStore = createPreferencesStore(AsyncStorage, Intl.DateTimeFormat().resolvedOptions().locale);

export function PreferencesProvider({ children }: PropsWithChildren) {
  const language = useStore(preferencesStore, (state) => state.language);
  const themeMode = useStore(preferencesStore, (state) => state.themeMode);
  const { setColorScheme } = useTheme();
  useEffect(() => { void preferencesStore.getState().hydrate(); }, []);
  useEffect(() => {
    setColorScheme(themeMode);
  }, [setColorScheme, themeMode]);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = language;
  }, [language]);
  return <>{children}</>;
}

export function usePreferences() {
  const state = useStore(preferencesStore);
  return { ...state, t: (key: MessageKey, values?: Record<string, string | number>) => translate(state.language, key, values) };
}
