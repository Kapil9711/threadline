import { useTheme } from 'react-native-fluid-styles';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'orders'
  | 'check'
  | 'clock'
  | 'store'
  | 'close'
  | 'phone'
  | 'user'
  | 'logout'
  | 'bell'
  | 'chevronRight'
  | 'back'
  | 'alert'
  | 'refresh'
  | 'menu';

type IconProps = {
  name: IconName;
  size?: number;
  tint?: string;
};

/**
 * Crisp vector icon component for Sunrise Tailors customer app.
 */
export function Icon({ name, size = 18, tint }: IconProps) {
  const { theme } = useTheme();
  const color = tint ?? theme.colors.text;

  switch (name) {
    case 'menu':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 7h16M4 12h16M4 17h12" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'orders':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={4} y={3} width={16} height={18} rx={3} stroke={color} strokeWidth={1.9} />
          <Path d="M8 8h8M8 12h8M8 16h5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'check':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
          <Path d="M8.5 12.5l2.4 2.4 4.8-5.2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'clock':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
          <Path d="M12 7v5l3.5 2" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'store':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 9l1.5-5h13L20 9v2a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-4-2z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M5 13v7h14v-7" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'close':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'phone':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"
            stroke={color}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'user':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={1.9} />
          <Path d="M4.5 20a7.5 7.5 0 0115 0" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'logout':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
          <Path d="M16 17l5-5-5-5M21 12H9" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'bell':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M13.73 21a2 2 0 01-3.46 0" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'chevronRight':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M9 6l6 6-6 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'back':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M15 6l-6 6 6 6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'alert':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
          <Path d="M12 8v5M12 16h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'refresh':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M21 12a9 9 0 11-2.64-6.36" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
          <Path d="M21 3v6h-6" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
  }
}
