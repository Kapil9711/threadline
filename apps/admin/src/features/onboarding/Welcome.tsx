import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BrandMark } from '../../ui/Brand';
import { Button, LanguageSwitch, PreferenceError } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { Copy, Heading, Screen } from '../../ui/Screen';
import { usePreferences } from '../preferences/Provider';
import { Artwork } from './Artwork';
import { advanceWelcome, welcomeSteps } from './steps';

/**
 * Multi-step onboarding experience with directional step transitions and exit animation.
 */
export function Welcome() {
  const { t, finishWelcome } = usePreferences();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentSlide = useRef(new Animated.Value(0)).current;
  const artScale = useRef(new Animated.Value(1)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenLift = useRef(new Animated.Value(0)).current;
  const transitioning = useRef(false);

  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const wide = !r.isCompact && fontScale < 1.4;
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const styles = useStyles({
    wide,
    step,
    topInset: insets.top,
    contentOpacity,
    contentSlide,
    artScale,
    screenOpacity,
    screenLift,
  });
  const page = welcomeSteps[step];
  const following = advanceWelcome(step);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduceMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  function changeStep(nextStep: number) {
    if (transitioning.current || exiting) return;
    if (reduceMotion) {
      setStep(nextStep);
      return;
    }
    const direction = nextStep > step ? 1 : -1;
    transitioning.current = true;
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentSlide, {
        toValue: -22 * direction,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(artScale, {
        toValue: 1.04,
        duration: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStep(nextStep);
      contentSlide.setValue(26 * direction);
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(contentSlide, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(artScale, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        transitioning.current = false;
      });
    });
  }

  function completeOnboarding() {
    if (exiting || transitioning.current) return;
    setExiting(true);
    if (reduceMotion) {
      finishWelcome();
      return;
    }
    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(screenLift, {
        toValue: -18,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      finishWelcome();
    });
  }

  return (
    <Screen centered={wide} edgeToEdge={!wide} safeEdges={wide ? ['top', 'bottom', 'left', 'right'] : ['bottom', 'left', 'right']}>
      <Animated.View style={styles.layout}>
        <View style={styles.heroPanel}>
          <Animated.View aria-hidden style={styles.artworkWrap}>
            <Artwork step={step} />
          </Animated.View>
          <View aria-hidden pointerEvents="none" style={styles.heroOverlay}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={theme.colors.brandBackdrop} stopOpacity={0.72} />
                  <Stop offset="50%" stopColor={theme.colors.brandBackdrop} stopOpacity={0.28} />
                  <Stop offset="100%" stopColor={theme.colors.brandBackdrop} stopOpacity={0.82} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={100} height={100} fill={`url(#${gradientId})`} />
            </Svg>
          </View>
          <View style={styles.heroTopBar}>
            <BrandMark inverse symbol showTagline={!wide} />
            {following !== null && (
              <Pressable
                accessibilityRole="button"
                disabled={exiting}
                onPress={completeOnboarding}
                style={styles.skipPill}
              >
                <Text style={styles.skipText}>{t('skip')}</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.topControls}>
            <View
              accessible
              accessibilityLabel={t('progress', { current: step + 1, total: welcomeSteps.length })}
              accessibilityLiveRegion="polite"
              style={styles.progressRow}
            >
              {welcomeSteps.map((item, index) => (
                <View key={item.title} aria-hidden style={styles.progressMarker(index)} />
              ))}
              <Text style={styles.stepCounter}>{`${step + 1}/${welcomeSteps.length}`}</Text>
            </View>
            <LanguageSwitch />
          </View>

          <Animated.View style={styles.animatedCopy}>
            <Heading>{t(page.title)}</Heading>
            <Copy>{t(page.body)}</Copy>
          </Animated.View>

          <PreferenceError />

          <View style={styles.actions}>
            <Button
              icon={following === null ? 'check' : 'chevronRight'}
              disabled={exiting}
              onPress={following === null ? completeOnboarding : () => changeStep(following)}
            >
              {t(following === null ? 'start' : 'next')}
            </Button>

            {step > 0 && (
              <Button
                kind="secondary"
                icon="chevronLeft"
                disabled={exiting}
                onPress={() => changeStep(step - 1)}
              >
                {t('back')}
              </Button>
            )}
          </View>
        </View>
      </Animated.View>
    </Screen>
  );
}

function useStyles({
  wide,
  step,
  topInset,
  contentOpacity,
  contentSlide,
  artScale,
  screenOpacity,
  screenLift,
}: {
  wide: boolean;
  step: number;
  topInset: number;
  contentOpacity: Animated.Value;
  contentSlide: Animated.Value;
  artScale: Animated.Value;
  screenOpacity: Animated.Value;
  screenLift: Animated.Value;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const { padding, radius, spacing } = r.tokens;
    const sheet = StyleSheet.create({
      layoutBase: {
        width: '100%',
        maxWidth: wide ? 960 : undefined,
        alignSelf: 'center',
        flex: wide ? undefined : 1,
        flexDirection: wide ? 'row' : 'column',
        borderRadius: wide ? radius.xl : 0,
        overflow: wide ? 'hidden' : 'visible',
        borderWidth: wide ? 1 : 0,
        borderColor: theme.colors.border,
        backgroundColor: wide ? theme.colors.surface : theme.colors.surface,
      },
      heroPanel: {
        flex: wide ? 0.48 : 1,
        minHeight: wide ? r.mvs(470) : r.mvs(360) + topInset,
        backgroundColor: theme.colors.brandBackdrop,
        overflow: 'hidden',
        position: 'relative',
      },
      artworkWrapBase: {
        overflow: 'hidden',
      },
      heroOverlay: {
        overflow: 'hidden',
      },
      heroTopBar: {
        paddingTop: (wide ? padding.xl : topInset + r.ms(10)),
        paddingHorizontal: padding.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
      },
      skipPillBase: {
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(999),
        backgroundColor: 'rgba(255, 252, 250, 0.18)',
        borderWidth: 1,
        borderColor: 'rgba(255, 252, 250, 0.28)',
      },
      skipText: {
        color: '#FFFCFA',
        fontSize: r.fs(13),
        fontWeight: '700',
      },
      card: {
        flex: wide ? 0.52 : undefined,
        marginTop: wide ? 0 : -r.ms(28),
        borderTopLeftRadius: wide ? 0 : r.ms(28),
        borderTopRightRadius: wide ? 0 : r.ms(28),
        backgroundColor: theme.colors.surface,
        paddingHorizontal: wide ? padding['3xl'] : padding.xl,
        paddingTop: wide ? padding['3xl'] : padding.xl,
        paddingBottom: padding['2xl'],
        gap: r.ms(16),
        justifyContent: wide ? 'center' : 'flex-start',
      },
      topControls: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.sm,
      },
      progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
      },
      stepCounter: {
        marginLeft: r.ms(4),
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.textMuted,
        fontVariant: ['tabular-nums'],
      },
      animatedCopyBase: {
        gap: r.ms(10),
      },
      actions: {
        gap: r.ms(10),
      },
      pressed: { opacity: 0.78 },
    });

    return {
      layout: [
        sheet.layoutBase,
        {
          opacity: screenOpacity,
          transform: [{ translateY: screenLift }],
        },
      ],
      heroPanel: sheet.heroPanel,
      artworkWrap: [StyleSheet.absoluteFill, sheet.artworkWrapBase, { transform: [{ scale: artScale }] }],
      heroOverlay: [StyleSheet.absoluteFill, sheet.heroOverlay],
      heroTopBar: sheet.heroTopBar,
      skipPill: ({ pressed }: PressableStateCallbackType) => [sheet.skipPillBase, pressed && sheet.pressed],
      skipText: sheet.skipText,
      card: sheet.card,
      topControls: sheet.topControls,
      progressRow: sheet.progressRow,
      progressMarker: (index: number) => ({
        width: r.ms(index === step ? 28 : 8),
        height: r.ms(7),
        borderRadius: r.ms(4),
        backgroundColor: index === step ? theme.colors.primary : theme.colors.lavender,
      }),
      stepCounter: sheet.stepCounter,
      animatedCopy: [
        sheet.animatedCopyBase,
        {
          opacity: contentOpacity,
          transform: [{ translateX: contentSlide }],
        },
      ],
      actions: sheet.actions,
    };
  }, [theme, r, wide, step, topInset, contentOpacity, contentSlide, artScale, screenOpacity, screenLift]);
}
