import { createStore } from 'zustand/vanilla';
import type { Language } from './messages';
import { createPreferenceWriter, type Preferences, preferencesKey, readPreferences, type ThemeMode } from './model.ts';

type Storage = { getItem: (key: string) => Promise<string | null>; setItem: (key: string, value: string) => Promise<void> };
type PreferenceState = Preferences & {
  ready: boolean;
  storageError: boolean;
  hydrate: () => Promise<void>;
  setLanguage: (language: Language) => void;
  setThemeMode: (themeMode: ThemeMode) => void;
  finishWelcome: () => void;
  resetWelcome: () => void;
  retry: () => void;
};

export function createPreferencesStore(storage: Storage, locale: string) {
  const write = createPreferenceWriter((value) => storage.setItem(preferencesKey, value));
  let version = 0;
  let readFailed = false;
  let hydrating: Promise<void> | undefined;
  return createStore<PreferenceState>((set, get) => {
    function persist(patch: Partial<Preferences>) {
      const { language, welcomeComplete, themeMode } = get();
      const next = { language, welcomeComplete, themeMode, ...patch };
      set(next);
      readFailed = false;
      const current = ++version;
      void write(next).then(
        () => { if (version === current) set({ storageError: false }); },
        () => { if (version === current) set({ storageError: true }); },
      );
    }

    function read() {
      const current = ++version;
      return storage.getItem(preferencesKey).then(
        (value) => {
          if (current !== version) return;
          readFailed = false;
          set({ ...readPreferences(value, locale), ready: true, storageError: false });
        },
        () => {
          if (current !== version) return;
          readFailed = true;
          set({ ready: true, storageError: true });
        },
      );
    }

    return {
      ...readPreferences(null, locale),
      ready: false,
      storageError: false,
      hydrate: () => hydrating ??= read(),
      setLanguage: (language) => persist({ language }),
      setThemeMode: (themeMode) => persist({ themeMode }),
      finishWelcome: () => persist({ welcomeComplete: true }),
      resetWelcome: () => persist({ welcomeComplete: false }),
      retry: () => { if (readFailed) void read(); else persist({}); },
    };
  });
}
