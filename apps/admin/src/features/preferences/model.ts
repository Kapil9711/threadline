import type { Language } from './messages';

export type ThemeMode = 'light' | 'dark';

export type Preferences = {
  language: Language;
  welcomeComplete: boolean;
  themeMode: ThemeMode;
};

export const preferencesKey = 'threadline.preferences.v1';

export function getDefaultLanguage(locale: string): Language {
  return locale.toLowerCase().split(/[-_]/)[0] === 'hi' ? 'hi' : 'en';
}

export function readPreferences(value: string | null, locale: string): Preferences {
  const defaults: Preferences = { language: getDefaultLanguage(locale), welcomeComplete: false, themeMode: 'light' };
  if (value === null) return defaults;
  try {
    const saved = JSON.parse(value) as Partial<Preferences> | null;
    if (!saved || typeof saved !== 'object') return defaults;
    return {
      language: saved.language === 'en' || saved.language === 'hi' ? saved.language : defaults.language,
      welcomeComplete: saved.welcomeComplete === true,
      themeMode: saved.themeMode === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return defaults;
  }
}

export function createPreferenceWriter(save: (value: string) => Promise<void>) {
  let pending = Promise.resolve();
  return (preferences: Preferences) => {
    const value = JSON.stringify(preferences);
    const request = pending.catch(() => undefined).then(() => save(value));
    pending = request;
    return request;
  };
}
