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

export const [threadlineLight, threadlineDark] = createThemePair<Record<never, never>>({
  name: 'sunrise-tailors',
  shared: {
    primary: '#49253F',
    brandBackdrop: '#49253F',
    secondary: '#675A65',
    accent: '#DBC4D5',
    danger: '#842D44',
    blush: '#F0DEE8',
    lavender: '#DBC4D5',
    readySurface: '#DCEBDF',
    progressSurface: '#F4E5C9',
    dangerSurface: '#F8E8EE',
  },
  light: {
    background: '#F8F4F0',
    surface: '#FFFCFA',
    text: '#2D202C',
    textMuted: '#675A65',
    border: '#E8DFE4',
  },
  dark: {
    primary: '#DBC4D5',
    background: '#211820',
    surface: '#302431',
    text: '#FCF6FA',
    textMuted: '#C9B9C4',
    border: '#574450',
  },
});

export const displayFont = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  web: 'Georgia, serif',
});
