import { Redirect, useRouter } from 'expo-router';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { loginCustomer } from '../api/customerApi';
import { AppError, CLIENT_ID } from '../api/http';
import { useCustomerAuth } from '../features/auth/store';
import { Button, Field } from '../ui/Controls';
import { ErrorModal } from '../ui/ErrorModal';
import { Copy, Heading, KeyboardAwareScreen } from '../ui/Screen';

/**
 * Phone-number sign-in screen for Sunrise Tailors customers.
 */
export default function Login() {
  const styles = useStyles();
  const router = useRouter();
  const ready = useCustomerAuth((s) => s.ready);
  const session = useCustomerAuth((s) => s.session);
  const signIn = useCustomerAuth((s) => s.signIn);

  const [phone, setPhone] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<{ title: string; message: string } | null>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);

  if (ready && session) {
    return <Redirect href="/(customer)" />;
  }

  async function handleLogin() {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7) {
      setFieldError('Enter a valid mobile number.');
      phoneRef.current?.focus();
      return;
    }

    if (!CLIENT_ID || CLIENT_ID === '00000000-0000-0000-0000-000000000000') {
      setModalError({
        title: 'Shop Not Configured',
        message: 'Sunrise Tailors client ID is missing in .env (EXPO_PUBLIC_CLIENT_ID). Please configure it before signing in.',
      });
      return;
    }

    setFieldError(undefined);
    setSubmitting(true);
    try {
      const nextSession = await loginCustomer(CLIENT_ID, phone.trim());
      await signIn(nextSession);
      router.replace('/(customer)');
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError('UNKNOWN', 'Unable to sign in right now.');
      if (appError.code === 'CUSTOMER_NOT_VERIFIED') {
        setModalError({
          title: 'Verification Required',
          message: 'Your number is not verified by Sunrise Tailors yet. Please visit or contact Sunrise Tailors to verify your account.',
        });
      } else {
        setModalError({
          title: 'Sign In Failed',
          message: appError.message,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAwareScreen edgeToEdge safeEdges={['bottom', 'left', 'right']}>
      <View style={styles.hero}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/branding/splash-mark.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandTag}>CUSTOMER PORTAL</Text>
            <Text style={styles.brandName}>Sunrise Tailors</Text>
          </View>
        </View>
        <Text style={styles.heroSubtitle}>
          Track your tailoring orders, fitting progress, and pickup readiness in real time.
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <Heading>Welcome back</Heading>
          <Copy>Sign in using the mobile number registered with Sunrise Tailors.</Copy>

          <Field
            ref={phoneRef}
            label="Mobile Number"
            icon="phone"
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              if (fieldError) setFieldError(undefined);
            }}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            returnKeyType="done"
            onSubmitEditing={() => void handleLogin()}
            error={fieldError}
            editable={!submitting}
          />

          <Button icon="check" onPress={() => void handleLogin()} disabled={submitting}>
            {submitting ? 'Checking Verification…' : 'Continue'}
          </Button>

          <Text style={styles.note}>
            Not verified yet? Ask Sunrise Tailors staff to verify your customer profile in the admin app.
          </Text>
        </View>
      </View>

      <ErrorModal
        open={Boolean(modalError)}
        title={modalError?.title ?? ''}
        message={modalError?.message ?? ''}
        onClose={() => setModalError(null)}
      />
    </KeyboardAwareScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  const insets = useSafeAreaInsets();
  return useMemo(() => StyleSheet.create({
    hero: {
      backgroundColor: theme.colors.brandBackdrop,
      paddingTop: insets.top + r.ms(28),
      paddingBottom: r.ms(38),
      paddingHorizontal: r.ms(r.isCompact ? 18 : 28),
      borderBottomLeftRadius: r.ms(28),
      borderBottomRightRadius: r.ms(28),
      gap: r.ms(14),
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(14),
    },
    logo: {
      width: r.ms(52),
      height: r.ms(52),
      borderRadius: r.ms(14),
    },
    brandTag: {
      fontSize: r.fs(11),
      fontWeight: '700',
      letterSpacing: 1.4,
      color: theme.colors.accent,
    },
    brandName: {
      fontSize: r.fs(24),
      fontWeight: '700',
      color: '#FFFCFA',
    },
    heroSubtitle: {
      fontSize: r.fs(14),
      lineHeight: r.ms(20),
      color: theme.colors.accent,
    },
    body: {
      flex: 1,
      paddingHorizontal: r.ms(r.isCompact ? 14 : 24),
      marginTop: -r.ms(20),
      paddingBottom: r.ms(24),
    },
    card: {
      width: '100%',
      maxWidth: 480,
      alignSelf: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: r.ms(24),
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: r.ms(22),
      gap: r.ms(14),
      shadowColor: '#2D202C',
      shadowOpacity: theme.isDark ? 0.25 : 0.08,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
    },
    note: {
      fontSize: r.fs(12),
      lineHeight: r.ms(18),
      color: theme.colors.textMuted,
      textAlign: 'center',
    },
  }), [theme, r, insets.top]);
}
