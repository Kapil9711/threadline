import { type ComponentRef, type ReactNode, type Ref, useId, useMemo } from 'react';
import type { ImageSourcePropType, PressableStateCallbackType } from 'react-native';
import { Image, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Client } from '../api/types';
import { usePreferences } from '../features/preferences/Provider';
import { BrandMark, studioPhotos } from './Brand';
import { Icon } from './Icon';
import { displayFont } from './theme';

type ShopTopBarProps = {
  variant: 'main' | 'back';
  photo?: keyof typeof studioPhotos;
  isAdmin?: boolean;
  activeClient?: Client | null;
  showClientPicker?: boolean;
  onOpenClientPicker?: () => void;
  pickerTriggerRef?: Ref<ComponentRef<typeof Pressable>>;
  onMenuPress?: () => void;
  onBack?: () => void;
  backDisabled?: boolean;
};

type ShopPageBannerProps = {
  title: string;
  subtitle?: string;
  photo?: keyof typeof studioPhotos;
  artwork?: ImageSourcePropType;
  bottomSlot?: ReactNode;
};

/**
 * Sticky edge-to-edge top bar starting behind the status bar with menu/back,
 * TailorCare logo/branding, and header-level client selection.
 */
export function ShopTopBar({
  variant,
  photo = 'studio',
  isAdmin = false,
  activeClient = null,
  showClientPicker = variant === 'main',
  onOpenClientPicker,
  pickerTriggerRef,
  onMenuPress,
  onBack,
  backDisabled = false,
}: ShopTopBarProps) {
  const { theme } = useTheme();
  const r = useResponsive();
  const { t } = usePreferences();
  const insets = useSafeAreaInsets();
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const styles = useTopBarStyles({ topInset: insets.top });

  return (
    <ImageBackground source={studioPhotos[photo]} resizeMode="cover" style={styles.backdrop}>
      <View aria-hidden pointerEvents="none" style={styles.overlay}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={theme.isDark ? '#34192D' : '#49253F'} stopOpacity={0.97} />
              <Stop offset="55%" stopColor={theme.isDark ? '#45203B' : '#5E2949'} stopOpacity={0.92} />
              <Stop offset="100%" stopColor={theme.isDark ? '#542644' : '#743052'} stopOpacity={0.82} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={'url(#' + gradientId + ')'} />
        </Svg>
      </View>

      <View style={styles.inner}>
        <View style={styles.topBar}>
          <View style={styles.leftCluster}>
            {variant === 'main' && onMenuPress && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('shopMenu')}
                onPress={onMenuPress}
                style={styles.iconButton}
              >
                <Icon name="menu" size={r.ms(20)} tint={theme.colors.white} />
              </Pressable>
            )}
            {variant === 'back' && onBack && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('back')}
                disabled={backDisabled}
                onPress={onBack}
                style={styles.backButton}
              >
                <Icon name="chevronLeft" size={r.ms(20)} tint={theme.colors.white} />
              </Pressable>
            )}
            <BrandMark inverse symbol showTagline />
          </View>

          {isAdmin && showClientPicker && onOpenClientPicker && (
            <Pressable
              ref={pickerTriggerRef}
              accessibilityRole="button"
              accessibilityLabel={activeClient ? t('viewingAsClient', { name: activeClient.labelName }) : t('selectClient')}
              onPress={onOpenClientPicker}
              style={styles.clientPill}
            >
              <Icon name="store" tint={theme.colors.progressSurface} size={r.ms(15)} />
              <Text numberOfLines={1} style={styles.clientPillText}>
                {activeClient ? activeClient.labelName : t('selectClient')}
              </Text>
              <Icon name="chevronDown" tint={theme.colors.blush} size={r.ms(14)} />
            </Pressable>
          )}
        </View>
      </View>
    </ImageBackground>
  );
}

/**
 * Scrollable hero title/subtitle banner sitting directly beneath ShopTopBar.
 */
export function ShopPageBanner({
  title,
  subtitle,
  photo = 'studio',
  artwork,
  bottomSlot,
}: ShopPageBannerProps) {
  const { theme } = useTheme();
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hasBottomSlot = !!bottomSlot;
  const styles = useBannerStyles({ hasBottomSlot });

  return (
    <View style={styles.wrapper}>
      <ImageBackground source={studioPhotos[photo]} resizeMode="cover" style={styles.backdrop}>
        <View aria-hidden pointerEvents="none" style={styles.overlay}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={theme.isDark ? '#34192D' : '#49253F'} stopOpacity={0.95} />
                <Stop offset="55%" stopColor={theme.isDark ? '#45203B' : '#5E2949'} stopOpacity={0.88} />
                <Stop offset="100%" stopColor={theme.isDark ? '#542644' : '#743052'} stopOpacity={0.76} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={'url(#' + gradientId + ')'} />
          </Svg>
        </View>

        <View aria-hidden pointerEvents="none" style={styles.curve}>
          <Svg width="100%" height="100%" viewBox="0 0 400 26" preserveAspectRatio="none">
            <Path
              d="M0,18 Q200,0 400,16 L400,26 L0,26 Z"
              fill={theme.colors.progressSurface}
              fillOpacity={theme.isDark ? 0.32 : 0.85}
            />
            <Path
              d="M0,22 Q200,5 400,20 L400,26 L0,26 Z"
              fill={theme.colors.background}
            />
          </Svg>
        </View>

        <View style={styles.inner}>
          <View style={styles.titles}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {artwork && <View aria-hidden pointerEvents="none" style={styles.artworkFrame}>
            <Image accessible={false} source={artwork} resizeMode="cover" style={styles.artwork} />
          </View>}
        </View>
      </ImageBackground>

      {bottomSlot && <View style={styles.bottomSlot}>{bottomSlot}</View>}
    </View>
  );
}

function useTopBarStyles({ topInset }: { topInset: number }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const horizontalPad = r.ms(r.isCompact ? 12 : 20);
    const sheet = StyleSheet.create({
      backdrop: {
        width: '100%',
        backgroundColor: theme.colors.primary,
        paddingTop: topInset > 0 ? topInset + r.ms(2) : r.ms(10),
        paddingBottom: r.ms(10),
        paddingHorizontal: horizontalPad,
        overflow: 'hidden',
      },
      overlay: StyleSheet.absoluteFill,
      inner: {
        width: '100%',
        maxWidth: !r.isCompact ? 1120 : undefined,
        alignSelf: 'center',
      },
      topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        flexWrap: 'wrap',
      },
      leftCluster: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
        flexShrink: 1,
      },
      iconButtonBase: {
        width: 44,
        height: 44,
        borderRadius: r.ms(14),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.24)',
      },
      backButtonBase: {
        width: 44,
        height: 44,
        borderRadius: r.ms(14),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.24)',
      },
      clientPillBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        minHeight: 40,
        maxWidth: r.isCompact ? 175 : 240,
        paddingVertical: r.ms(7),
        paddingHorizontal: r.ms(12),
        borderRadius: r.ms(999),
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.28)',
      },
      clientPillText: {
        color: theme.colors.white,
        fontSize: r.fs(12),
        fontWeight: '600',
        flexShrink: 1,
      },
      pressed: { opacity: 0.8 },
    });

    return {
      backdrop: sheet.backdrop,
      overlay: sheet.overlay,
      inner: sheet.inner,
      topBar: sheet.topBar,
      leftCluster: sheet.leftCluster,
      iconButton: ({ pressed }: PressableStateCallbackType) => [sheet.iconButtonBase, pressed && sheet.pressed],
      backButton: ({ pressed }: PressableStateCallbackType) => [sheet.backButtonBase, pressed && sheet.pressed],
      clientPill: ({ pressed }: PressableStateCallbackType) => [sheet.clientPillBase, pressed && sheet.pressed],
      clientPillText: sheet.clientPillText,
    };
  }, [theme, r, topInset]);
}

function useBannerStyles({ hasBottomSlot }: { hasBottomSlot: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const horizontalPad = r.ms(r.isCompact ? 12 : 20);
    const sheet = StyleSheet.create({
      wrapper: { width: '100%', marginBottom: hasBottomSlot ? r.ms(6) : 0 },
      backdrop: {
        width: '100%',
        backgroundColor: theme.colors.primary,
        paddingTop: r.ms(6),
        paddingBottom: r.ms(hasBottomSlot ? 36 : 24),
        paddingHorizontal: horizontalPad,
        overflow: 'hidden',
      },
      overlay: StyleSheet.absoluteFill,
      curve: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -1,
        height: r.ms(22),
      },
      inner: {
        width: '100%',
        maxWidth: !r.isCompact ? 1120 : undefined,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.tokens.spacing.md,
      },
      titles: { flex: 1, minWidth: 0, gap: r.tokens.spacing.xs },
      artworkFrame: {
        width: r.isCompact ? r.ms(96) : Math.min(r.ms(184), 200),
        maxWidth: '30%',
        aspectRatio: 2,
        borderRadius: r.tokens.radius.md,
        overflow: 'hidden',
      },
      artwork: { width: '100%', height: '100%' },
      title: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(r.isCompact ? 26 : 32),
        lineHeight: r.ms(r.isCompact ? 32 : 38),
        color: theme.colors.white,
      },
      subtitle: {
        color: theme.colors.blush,
        fontSize: r.fs(13),
        lineHeight: r.ms(18),
      },
      bottomSlot: {
        width: '100%',
        maxWidth: !r.isCompact ? 1120 : undefined,
        alignSelf: 'center',
        paddingHorizontal: horizontalPad,
        marginTop: -r.ms(24),
      },
    });
    return sheet;
  }, [theme, r, hasBottomSlot]);
}
