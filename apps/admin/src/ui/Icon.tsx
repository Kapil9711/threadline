import Svg, { Path } from 'react-native-svg';
import { useResponsive, useTheme } from 'react-native-fluid-styles';

const paths = {
  add: 'M12 5v14M5 12h14',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chevronLeft: 'm15 6-6 6 6 6',
  chevronRight: 'm9 6 6 6-6 6',
  close: 'm6 6 12 12M18 6 6 18',
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  orders: 'M7 3h8l4 4v14H5V3h2z M14 3v5h5 M8 12h8 M8 16h8',
  settings: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
  signOut: 'M10 4H4v16h6 M10 12h11 M17 8l4 4-4 4',
  calendar: 'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16 M8 15h3',
  alert: 'M12 3 2 21h20L12 3z M12 9v5 M12 17v.1',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35',
  chevronDown: 'm6 9 6 6 6-6',
  arrowRight: 'M5 12h14 M13 6l6 6-6 6',
  store: 'M3 9l1-5h16l1 5 M4 9v11h16V9 M9 20v-6h6v6',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  check: 'M5 13l4 4L19 7',
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94 M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19 M14.12 14.12a3 3 0 1 1-4.24-4.24 M1 1l22 22',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, tint, size }: { name: IconName; tint?: string; size?: number }) {
  const { theme } = useTheme();
  const r = useResponsive();
  const dimension = size ?? r.tokens.icon.sm;
  return <Svg width={dimension} height={dimension} viewBox="0 0 24 24" accessible={false} focusable={false}>
    <Path d={paths[name]} fill="none" stroke={tint ?? theme.colors.primary} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
