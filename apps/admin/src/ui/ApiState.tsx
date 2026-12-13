import type { PropsWithChildren } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { ApiError } from '../api/http';
import { usePreferences } from '../features/preferences/Provider';
import type { MessageKey } from '../features/preferences/messages';
import { ErrorModal } from './ErrorModal';

export function apiErrorMessage(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'requestError';
  if (error.code === 'INVALID_CREDENTIALS') return 'invalidCredentials';
  if (error.code === 'CUSTOMER_PHONE_EXISTS') return 'customerPhoneExists';
  if (error.status === undefined) return 'connectionError';
  switch (error.status) {
    case 400: return 'requestInvalid';
    case 401: return 'sessionExpired';
    case 403: return 'accessDenied';
    case 404: return 'notFound';
    case 409: return 'conflict';
    case 429: return 'rateLimited';
    default: return 'requestError';
  }
}

export function ApiFeedback({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = usePreferences();
  const [dismissedFor, setDismissedFor] = useState<unknown>(null);

  useEffect(() => {
    if (!error) setDismissedFor(null);
  }, [error]);

  const open = !!error && dismissedFor !== error;
  return (
    <ErrorModal
      open={open}
      error={error}
      message={error ? t(apiErrorMessage(error)) : ''}
      onDismiss={() => setDismissedFor(error)}
      onRetry={retry}
    />
  );
}

export function hasServerFieldError(error: unknown, field: string) {
  return error instanceof ApiError && error.fields.some((entry) => entry.field === field);
}

export function LoadingRows({ count = 4 }: { count?: number }) {
  const styles = useLoadingRowsStyles();
  const { t } = usePreferences();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} accessibilityState={{ busy: true }}
    style={styles.panel}>
    {Array.from({ length: count }, (_, index) => <View key={index} aria-hidden
      style={styles.row} />)}
  </View>;
}

export function EmptyState({ children }: PropsWithChildren) {
  const styles = useEmptyStateStyles();
  return <View style={styles.panel}>
    <Text style={styles.message} accessibilityLiveRegion="polite">{children}</Text>
  </View>;
}

function useEmptyStateStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      panel: { backgroundColor: theme.colors.blush },
    });
    return {
      panel: [theme.styles.Card, sheet.panel],
      message: theme.styles.Text,
    };
  }, [theme]);
}

function useLoadingRowsStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      row: { backgroundColor: theme.colors.blush, height: r.mvs(56), borderRadius: r.ms(9) },
    });
    return {
      ...sheet,
      panel: [theme.styles.Card, theme.styles.g1],
    };
  }, [theme, r]);
}
