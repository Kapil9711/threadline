import { Platform } from 'react-native';
import { createThemePair } from 'react-native-fluid-styles';

declare module 'react-native-fluid-styles' {
  interface CustomThemeColors {
    brandBackdrop: string;
    blush: string;
    lavender: string;
    readySurface: string;
    progressSurface: string;
    dangerSurface: string;
  }
}

export const [sunriseLight, sunriseDark] = createThemePair<Record<never, never>>({
  name: 'sunrise-tailors',
  shared: {
    primary: '#D9480F',
    brandBackdrop: '#5C162E',
    secondary: '#73575E',
    accent: '#FDE68A',
    danger: '#DC2626',
    blush: '#FFF0E5',
    lavender: '#FED7AA',
    readySurface: '#DCFCE7',
    progressSurface: '#FEF3C7',
    dangerSurface: '#FEE2E2',
  },
  light: {
    background: '#FFF9F5',
    surface: '#FFFFFF',
    text: '#261318',
    textMuted: '#73575E',
    border: '#F0DFD5',
  },
  dark: {
    primary: '#FB923C',
    background: '#1A0D12',
    surface: '#28141C',
    text: '#FFF7F2',
    textMuted: '#D4B8C0',
    border: '#472633',
  },
});

export const threadlineLight = sunriseLight;
export const threadlineDark = sunriseDark;

export const displayFont = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  web: 'Georgia, serif',
});
