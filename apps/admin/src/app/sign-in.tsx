import { Redirect, useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useStore } from 'zustand';
import { useSignIn } from '../features/auth/queries';
import { authStore } from '../features/auth/session';
import { useSession } from '../features/auth/use-session';
import { landingRoute } from '../features/navigation/shop-navigation';
import { validateSignIn } from '../features/auth/validation';
import { usePreferences } from '../features/preferences/Provider';
import { ApiFeedback, LoadingRows } from '../ui/ApiState';
import { BrandMark } from '../ui/Brand';
import { Button, LanguageSwitch, PreferenceError } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { LoadingModal } from '../ui/LoadingModal';
import { Copy, Heading, KeyboardAwareScreen } from '../ui/Screen';
import { Field } from '../ui/Shop';

type Role = 'admin' | 'client';

const signInPhoto = require('../../assets/studio/sign-in-atelier.jpg');

/**
 * Responsive sign-in screen with an edge-to-edge mobile hero, segmented role switcher,
 * and split studio card on tablet/foldable viewports.
 */
export default function SignIn() {
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const r = useResponsive();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const wide = !r.isCompact && fontScale < 1.4;
  const gradient = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { ready, t, resetWelcome } = usePreferences();
  const [role, setRole] = useState<Role>('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const entrance = useRef(new Animated.Value(0)).current;

  const login = useSignIn();
  const { session } = useSession();
  const expired = useStore(authStore, (state) => state.expired);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const errors = validateSignIn(email, password);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!active) return;
      setReduceMotion(value);
      if (value) {
        entrance.setValue(1);
      } else {
        Animated.timing(entrance, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    });
    return () => { active = false; };
  }, [entrance]);

  const styles = useStyles({ wide, topInset: insets.top, entrance, reduceMotion });

  function submit() {
    setSubmitted(true);
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
    else login.submit({ email: email.trim(), password, role });
  }

  if (session) {
    return <Redirect href={landingRoute(session.account)} />;
  }

  return (
    <KeyboardAwareScreen
      centered={wide}
      edgeToEdge={!wide}
      safeEdges={wide ? ['top', 'bottom', 'left', 'right'] : ['bottom', 'left', 'right']}
    >
      <Animated.View style={styles.layout}>
        <View style={styles.artworkPanel}>
          <View aria-hidden pointerEvents="none" style={styles.artworkLayer}>
            <Image
              accessible={false}
              source={signInPhoto}
              resizeMode="cover"
              style={styles.artwork}
            />
            <View style={styles.artworkLayer}>
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop offset="0%" stopColor={styles.artworkTint} stopOpacity={0.88} />
                    <Stop offset="55%" stopColor={styles.artworkTint} stopOpacity={0.68} />
                    <Stop offset="100%" stopColor={styles.artworkTint} stopOpacity={0.82} />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width={100} height={100} fill={`url(#${gradient})`} />
              </Svg>
            </View>
          </View>
          <View style={styles.brandHeader}>
            <BrandMark inverse symbol showTagline />
          </View>
        </View>

        <View style={styles.form}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Heading>{t('signIn')}</Heading>
              <Copy>{t('signInHelp')}</Copy>
            </View>
            {ready ? <LanguageSwitch /> : <LoadingRows count={1} />}
          </View>

          <View accessibilityRole="radiogroup" style={styles.roleTrack}>
            {(['admin', 'client'] as const).map((item) => {
              const selected = role === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: login.isPending }}
                  disabled={login.isPending}
                  onPress={() => {
                    setRole(item);
                    login.reset();
                  }}
                  style={styles.roleSegment(selected)}
                >
                  <Icon
                    name={item === 'admin' ? 'store' : 'customers'}
                    size={16}
                    tint={selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.textMuted}
                  />
                  <Text style={styles.roleSegmentText(selected)}>{t(item)}</Text>
                </Pressable>
              );
            })}
          </View>

          <Field
            ref={emailInput}
            label={t('email')}
            placeholder="you@example.com"
            error={submitted && errors.email ? t('invalidEmail') : undefined}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            editable={!login.isPending}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              login.reset();
            }}
            returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()}
          />

          <View style={styles.passwordGroup}>
            <Field
              ref={passwordInput}
              label={t('password')}
              placeholder={t('missingPassword')}
              error={submitted && errors.password ? t('missingPassword') : undefined}
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoComplete="current-password"
              value={password}
              editable={!login.isPending}
              onChangeText={(value) => {
                setPassword(value);
                login.reset();
              }}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisible((current) => !current)}
              style={styles.togglePassword}
            >
              <Text style={styles.togglePasswordText}>{t(visible ? 'hidePassword' : 'showPassword')}</Text>
            </Pressable>
          </View>

          {expired && !login.error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('sessionExpired')}
            </Text>
          )}
          <ApiFeedback error={login.error} />
          <PreferenceError />

          <Button icon="check" onPress={submit} disabled={login.isPending}>
            {t(login.isPending ? 'signingIn' : 'signIn')}
          </Button>

          <View style={styles.footer}>
            <View style={styles.footerItem}>
              <Button
                kind="secondary"
                icon="chevronLeft"
                onPress={() => {
                  resetWelcome();
                  router.replace('/');
                }}
                disabled={login.isPending}
              >
                {t('start')}
              </Button>
            </View>
            <View style={styles.footerItem}>
              <Button
                kind="quiet"
                icon="settings"
                onPress={() => router.push('/preferences')}
                disabled={login.isPending}
              >
                {t('settings')}
              </Button>
            </View>
          </View>
        </View>
      </Animated.View>

      <LoadingModal open={login.isPending} title={t('signingIn')} message={t('pleaseWait')} />
    </KeyboardAwareScreen>
  );
}

function useStyles({
  wide,
  topInset,
  entrance,
  reduceMotion,
}: {
  wide: boolean;
  topInset: number;
  entrance: Animated.Value;
  reduceMotion: boolean;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const { padding, radius, spacing } = r.tokens;
    const translateY = reduceMotion
      ? 0
      : entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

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
        backgroundColor: theme.colors.surface,
      },
      artworkPanel: {
        flex: wide ? 0.44 : undefined,
        minHeight: wide ? r.mvs(480) : undefined,
        height: wide ? undefined : r.mvs(230) + topInset,
        backgroundColor: theme.colors.brandBackdrop,
        paddingTop: wide ? padding['2xl'] : topInset + r.ms(16),
        paddingBottom: wide ? padding['2xl'] : r.ms(40),
        paddingHorizontal: wide ? padding['2xl'] : padding.lg,
        overflow: 'hidden',
        justifyContent: 'flex-start',
      },
      brandHeader: {
        gap: spacing.xs,
      },
      artwork: {
        width: '100%',
        height: '100%',
      },
      form: {
        flex: wide ? 0.56 : 1,
        minWidth: 0,
        marginTop: wide ? 0 : -r.ms(26),
        borderTopLeftRadius: wide ? 0 : r.ms(28),
        borderTopRightRadius: wide ? 0 : r.ms(28),
        paddingHorizontal: wide ? padding['3xl'] : padding.xl,
        paddingTop: wide ? padding['3xl'] : padding.xl,
        paddingBottom: padding['2xl'],
        backgroundColor: theme.colors.surface,
        gap: spacing.md,
        justifyContent: wide ? 'center' : undefined,
      },
      headingRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.sm,
      },
      headingCopy: {
        flex: 1,
        minWidth: 0,
        gap: r.ms(4),
      },
      roleTrack: {
        flexDirection: 'row',
        padding: r.ms(4),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: r.ms(6),
      },
      roleSegmentBase: {
        flex: 1,
        minHeight: r.ms(42),
        borderRadius: r.ms(12),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(6),
        paddingHorizontal: r.ms(10),
      },
      roleSegmentTextBase: {
        fontSize: r.fs(13.5),
        fontWeight: '700',
      },
      passwordGroup: {
        gap: r.ms(4),
      },
      togglePasswordBase: {
        alignSelf: 'flex-end',
        paddingVertical: r.ms(4),
        paddingHorizontal: r.ms(6),
      },
      togglePasswordText: {
        fontSize: r.fs(12.5),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      footer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        paddingTop: spacing.xs,
      },
      footerItem: {
        flexGrow: 1,
      },
      pressed: { opacity: 0.78 },
    });

    return {
      layout: [
        sheet.layoutBase,
        { opacity: reduceMotion ? 1 : entrance, transform: [{ translateY }] },
      ],
      artworkPanel: sheet.artworkPanel,
      brandHeader: sheet.brandHeader,
      artwork: sheet.artwork,
      artworkLayer: StyleSheet.absoluteFill,
      artworkTint: theme.colors.brandBackdrop,
      form: sheet.form,
      headingRow: sheet.headingRow,
      headingCopy: sheet.headingCopy,
      roleTrack: sheet.roleTrack,
      roleSegment: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.roleSegmentBase,
        { backgroundColor: selected ? theme.colors.primary : 'transparent' },
        pressed && sheet.pressed,
      ],
      roleSegmentText: (selected: boolean) => [
        sheet.roleSegmentTextBase,
        {
          color: selected
            ? (theme.isDark ? '#211820' : theme.colors.white)
            : theme.colors.textMuted,
        },
      ],
      passwordGroup: sheet.passwordGroup,
      togglePassword: ({ pressed }: PressableStateCallbackType) => [
        sheet.togglePasswordBase,
        pressed && sheet.pressed,
      ],
      togglePasswordText: sheet.togglePasswordText,
      error: [theme.styles.Text, theme.styles.text.danger],
      footer: sheet.footer,
      footerItem: sheet.footerItem,
    };
  }, [theme, r, wide, topInset, entrance, reduceMotion]);
}
