import Svg, { Path } from 'react-native-svg';
import { color } from './theme';

const paths = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  orders: 'M7 3h8l4 4v14H5V3h2z M14 3v5h5 M8 12h8 M8 16h8',
  settings: 'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
  signOut: 'M10 4H4v16h6 M10 12h11 M17 8l4 4-4 4',
  calendar: 'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16 M8 15h3',
  alert: 'M12 3 2 21h20L12 3z M12 9v5 M12 17v.1',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, tint = color.plum, size = 19 }: { name: IconName; tint?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false} focusable={false}>
    <Path d={paths[name]} fill="none" stroke={tint} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
