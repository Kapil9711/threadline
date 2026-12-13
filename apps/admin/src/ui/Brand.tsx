import { useId, useMemo } from 'react';
import { Image, ImageBackground, StyleSheet, Text, View } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { usePreferences } from '../features/preferences/Provider';
import { displayFont } from './theme';

export const studioPhotos = {
  studio: require('../../assets/onboarding/welcome.jpg'),
  customers: require('../../assets/onboarding/customers.jpg'),
  orders: require('../../assets/onboarding/orders.jpg'),
  guest: require('../../assets/studio/guest-atelier.jpg'),
};
const mark = require('../../assets/branding/splash-mark.png');

export function BrandMark({ inverse = false, symbol = false, showTagline = !symbol }: { inverse?: boolean; symbol?: boolean; showTagline?: boolean }) {
  const { t, language } = usePreferences();
  const { theme } = useTheme();
  const r = useResponsive();
  const size = r.ms(symbol && inverse ? 34 : 38);
  const tint = inverse ? theme.colors.white : theme.colors.primary;
  const styles = useStyles({ size, tint, inverse, compact: symbol && inverse });
  return <View style={styles.mark}>
    {symbol && <View aria-hidden style={styles.symbol}>
      <Image source={mark} resizeMode="contain" style={styles.image} />
    </View>}
    <View style={styles.textWrap}>
      <Text numberOfLines={1} style={styles.title}>{t('brand')}</Text>
      {showTagline && <Text numberOfLines={1} style={styles.subtitle}>
        {language === 'hi' ? 'सिलाई की दुकान' : 'TAILOR SHOP'}
      </Text>}
    </View>
  </View>;
}

export function BrandHeader({ title, subtitle, photo = 'studio' }: { title: string; subtitle?: string; photo?: keyof typeof studioPhotos }) {
  const guest = photo === 'guest';
  const styles = useBrandHeaderStyles(guest);
  const { theme } = useTheme();
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, '');
  return <ImageBackground source={studioPhotos[photo]} resizeMode="cover" accessible={false}
    style={styles.background} imageStyle={styles.photo}>
    <View aria-hidden pointerEvents="none" style={styles.overlay}>
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id={gradient} x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%" stopColor={theme.colors.brandBackdrop} stopOpacity={1} />
          <Stop offset="45%" stopColor={theme.colors.brandBackdrop} stopOpacity={0.97} />
          <Stop offset="72%" stopColor={theme.colors.brandBackdrop} stopOpacity={guest ? 0.32 : 0.81} />
          <Stop offset="100%" stopColor={theme.colors.brandBackdrop} stopOpacity={guest ? 0.1 : 0.45} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={'url(#' + gradient + ')'} />
      </Svg>
    </View>
    <View style={styles.titles}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  </ImageBackground>;
}

function useBrandHeaderStyles(guest: boolean) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      background: {
        backgroundColor: theme.colors.brandBackdrop,
        borderRadius: r.tokens.radius.lg,
        overflow: 'hidden',
        paddingHorizontal: r.tokens.padding.lg,
        paddingVertical: r.tokens.padding.lg,
        minHeight: guest ? r.ms(r.isCompact ? 128 : 168) : undefined,
        justifyContent: 'center',
      },
      titles: { width: guest ? '53%' : '100%', gap: r.tokens.spacing.xs },
      guestPhoto: { left: '38%', width: '62%', height: '100%' },
      title: { fontFamily: displayFont, fontWeight: '700', color: theme.colors.white, fontSize: r.fs(r.isCompact ? 26 : 32), lineHeight: r.ms(r.isCompact ? 32 : 38) },
      subtitle: { color: theme.colors.accent, fontSize: r.fs(13), lineHeight: r.ms(18) },
    });
    return {
      ...sheet,
      overlay: StyleSheet.absoluteFill,
      photo: guest ? sheet.guestPhoto : undefined,
    };
  }, [theme, r, guest]);
}

function useStyles({ size, tint, inverse, compact }: { size: number; tint: string; inverse: boolean; compact: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      symbol: {
        width: size,
        height: size,
        borderRadius: r.ms(11),
        backgroundColor: inverse ? 'rgba(255, 255, 255, 0.16)' : theme.colors.primary,
        borderWidth: inverse ? 1 : 0,
        borderColor: inverse ? 'rgba(255, 255, 255, 0.24)' : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      },
      image: { width: size * 0.78, height: size * 0.78 },
      textWrap: { flexShrink: 1 },
      title: {
        color: tint,
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(compact ? 19 : 26),
        lineHeight: r.ms(compact ? 23 : 34),
      },
      subtitle: {
        color: inverse ? theme.colors.accent : theme.colors.textMuted,
        fontWeight: '600',
        fontSize: r.fs(compact ? 9 : 11),
        letterSpacing: compact ? 0.6 : 0,
      },
    });
    return {
      ...sheet,
      mark: [theme.styles.row, theme.styles.alignItems.center, theme.styles.g2],
    };
  }, [theme, r, size, tint, inverse, compact]);
}
