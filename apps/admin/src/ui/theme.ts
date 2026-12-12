import { createThemePair } from 'react-native-fluid-styles';

const hex = (value: string) => value;
const sharedColors = {
  primary: hex('#49253F'),
  secondary: hex('#675A65'),
  accent: hex('#DBC4D5'),
  success: hex('#496653'),
  danger: hex('#842D44'),
  warning: hex('#8C611C'),
  info: hex('#49617E'),
};

export const [threadlineLight, threadlineDark] = createThemePair({
  name: 'threadline',
  fontFamily: 'Inter',
  shared: sharedColors,
  light: {
    background: '#F8F4F0',
    surface: '#FFFCFA',
    text: '#2D202C',
    textMuted: hex('#675A65'),
    border: '#E8DFE4',
  },
  dark: {
    primary: hex('#DBC4D5'),
    secondary: '#D3BECD',
    background: '#211820',
    surface: '#302431',
    text: '#FCF6FA',
    textMuted: '#C9B9C4',
    border: '#574450',
  },
});

export const color = {
  paper: '#F8F4F0',
  surface: '#FFFCFA',
  ink: '#2D202C',
  muted: hex('#675A65'),
  plum: hex('#49253F'),
  line: '#E8DFE4',
  rose: '#F0DEE8',
  lilac: hex('#DBC4D5'),
  amber: '#F4E5C9',
  danger: hex('#842D44'),
  dangerSurface: '#F8E8EE',
};

export const displayFont = 'DM Serif Display';
