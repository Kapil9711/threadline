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
    primary: '#E85D04',
    brandBackdrop: '#1E1B3A',
    secondary: '#6B6275',
    accent: '#FDE68A',
    danger: '#DC2626',
    blush: '#FFF1E6',
    lavender: '#FDE68A',
    readySurface: '#DCFCE7',
    progressSurface: '#FEF3C7',
    dangerSurface: '#FEE2E2',
  },
  light: {
    background: '#FAF7F4',
    surface: '#FFFFFF',
    text: '#1E1B2E',
    textMuted: '#6B6275',
    border: '#EDE4DC',
  },
  dark: {
    primary: '#FB923C',
    background: '#141225',
    surface: '#201D38',
    text: '#FFFBF7',
    textMuted: '#C4BDD6',
    border: '#353056',
  },
});

export const threadlineLight = sunriseLight;
export const threadlineDark = sunriseDark;

export const displayFont = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  web: 'Georgia, serif',
});
