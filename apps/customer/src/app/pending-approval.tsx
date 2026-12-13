import { Redirect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { loginCustomer } from '../api/customerApi';
import { AppError } from '../api/http';
import { useCustomerAuth } from '../features/auth/store';
import { Button } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { Copy, Heading, Screen } from '../ui/Screen';

/**
 * Screen shown after an unregistered customer submits an approval request.
 * Automatically re-checks verification status on mount/reopen and supports manual refresh.
 */
export default function PendingApprovalScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const ready = useCustomerAuth((s) => s.ready);
  const session = useCustomerAuth((s) => s.session);
  const pendingApproval = useCustomerAuth((s) => s.pendingApproval);
  const signIn = useCustomerAuth((s) => s.signIn);
  const setPendingApproval = useCustomerAuth((s) => s.setPendingApproval);

  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const checkingRef = useRef(false);

  const checkStatus = useCallback(async (manual = false) => {
    if (!pendingApproval || checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);
    if (manual) setStatusMessage(null);
    try {
      const nextSession = await loginCustomer(pendingApproval.clientId, pendingApproval.phone, pendingApproval.name || undefined);
      await signIn(nextSession);
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError('UNKNOWN', 'Unable to check approval status.');
      if (appError.code === 'CUSTOMER_NOT_VERIFIED') {
        if (manual) setStatusMessage('Still waiting for shop approval. Please check again shortly.');
      } else {
        setStatusMessage(appError.message);
      }
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, [pendingApproval, signIn]);

  useEffect(() => {
    if (ready && pendingApproval && !session) {
      void checkStatus(false);
    }
  }, [ready, pendingApproval, session, checkStatus]);

  if (ready && session) {
    return <Redirect href="/(customer)" />;
  }
  if (ready && !pendingApproval) {
    return <Redirect href="/login" />;
  }

  return (
    <Screen
      edgeToEdge
      safeEdges={['bottom', 'left', 'right']}
      refreshing={checking}
      onRefresh={() => void checkStatus(true)}
    >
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
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <View aria-hidden style={styles.iconBadge}>
            <Icon name="clock" size={28} tint={theme.colors.primary} />
          </View>
          <Heading>Awaiting Approval</Heading>
          <Copy>
            Your request has been sent to Sunrise Tailors. Once the shop verifies your number, you will be signed in automatically.
          </Copy>

          {pendingApproval && (
            <View style={styles.summaryBox}>
              {!!pendingApproval.name && (
                <View style={styles.summaryRow}>
                  <Icon name="user" size={16} tint={theme.colors.textMuted} />
                  <Text style={styles.summaryText}>{pendingApproval.name}</Text>
                </View>
              )}
              <View style={styles.summaryRow}>
                <Icon name="phone" size={16} tint={theme.colors.textMuted} />
                <Text style={styles.summaryText}>{pendingApproval.phone}</Text>
              </View>
            </View>
          )}

          {statusMessage && (
            <View accessibilityLiveRegion="polite" style={styles.noticeBox}>
              <Text style={styles.noticeText}>{statusMessage}</Text>
            </View>
          )}

          <Button icon="refresh" onPress={() => void checkStatus(true)} disabled={checking}>
            {checking ? 'Checking Status…' : 'Check Approval Status'}
          </Button>
          <Button
            kind="secondary"
            onPress={() => void setPendingApproval(null)}
            disabled={checking}
          >
            Use a Different Number
          </Button>
        </View>
      </View>
    </Screen>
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
      paddingBottom: r.ms(32),
      paddingHorizontal: r.ms(24),
      borderBottomLeftRadius: r.ms(28),
      borderBottomRightRadius: r.ms(28),
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(14),
    },
    logo: {
      width: r.ms(48),
      height: r.ms(48),
      borderRadius: r.ms(12),
    },
    brandTag: {
      fontSize: r.fs(11),
      fontWeight: '700',
      letterSpacing: 1.2,
      color: 'rgba(255, 253, 249, 0.72)',
    },
    brandName: {
      fontSize: r.fs(24),
      fontWeight: '700',
      color: '#FFFCFA',
    },
    body: {
      flex: 1,
      paddingHorizontal: r.ms(20),
      marginTop: -r.ms(18),
      paddingBottom: r.ms(32),
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: r.ms(20),
      padding: r.ms(20),
      borderWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(14),
      shadowColor: '#2D202C',
      shadowOpacity: 0.08,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    iconBadge: {
      width: r.ms(56),
      height: r.ms(56),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.blush,
    },
    summaryBox: {
      backgroundColor: theme.colors.background,
      borderRadius: r.ms(14),
      padding: r.ms(14),
      borderWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(8),
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(8),
    },
    summaryText: {
      fontSize: r.fs(14),
      fontWeight: '600',
      color: theme.colors.text,
    },
    noticeBox: {
      backgroundColor: theme.colors.blush,
      borderRadius: r.ms(12),
      padding: r.ms(12),
    },
    noticeText: {
      fontSize: r.fs(13),
      fontWeight: '600',
      color: theme.colors.primary,
    },
  }), [theme, r, insets.top]);
}
