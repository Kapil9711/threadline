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
  name: 'tailorcare',
  shared: {
    brandBackdrop: '#49253F',
    accent: '#DBC4D5',
    lavender: '#DBC4D5',
  },
  light: {
    primary: '#49253F',
    secondary: '#675A65',
    danger: '#842D44',
    blush: '#F0DEE8',
    readySurface: '#DCEBDF',
    progressSurface: '#F4E5C9',
    dangerSurface: '#F8E8EE',
    background: '#F8F4F0',
    surface: '#FFFCFA',
    text: '#2D202C',
    textMuted: '#675A65',
    border: '#E8DFE4',
  },
  dark: {
    primary: '#E8B8D8',
    secondary: '#C9B9C4',
    danger: '#F28BA8',
    blush: '#3D2838',
    readySurface: '#1F3A2A',
    progressSurface: '#45341A',
    dangerSurface: '#4A202D',
    background: '#191218',
    surface: '#261D25',
    text: '#FCF6FA',
    textMuted: '#C9B9C4',
    border: '#4D3B47',
  },
});

export const displayFont = Platform.select({ ios: 'Georgia', android: 'serif', web: 'Georgia, serif' });
