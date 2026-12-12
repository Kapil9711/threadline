import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../api/http';
import { usePreferences } from '../features/preferences/Provider';
import type { MessageKey } from '../features/preferences/messages';
import { Button } from './Controls';
import { color } from './theme';

export function apiErrorMessage(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'requestError';
  if (error.code === 'INVALID_CREDENTIALS') return 'invalidCredentials';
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
  if (!error) return null;
  return (
    <View style={[styles.notice, styles.errorNotice]}>
      <Text accessibilityRole="alert" style={styles.error}>{t(apiErrorMessage(error))}</Text>
      {retry && <Button kind="secondary" onPress={retry}>{t('retry')}</Button>}
    </View>
  );
}

export function hasServerFieldError(error: unknown, field: string) {
  return error instanceof ApiError && error.fields.some((entry) => entry.field === field);
}

export function LoadingRows({ count = 4 }: { count?: number }) {
  const { t } = usePreferences();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} accessibilityState={{ busy: true }} style={styles.rows}>
      {Array.from({ length: count }, (_, index) => <View key={index} aria-hidden style={styles.skeleton} />)}
    </View>
  );
}

export function EmptyState({ children }: PropsWithChildren) {
  return <Text style={styles.notice} accessibilityLiveRegion="polite">{children}</Text>;
}

const styles = StyleSheet.create({
  notice: { color: color.ink, padding: 14, borderRadius: 12, gap: 8, backgroundColor: color.rose },
  errorNotice: { backgroundColor: color.dangerSurface },
  error: { color: color.danger },
  rows: { gap: 8 },
  skeleton: { backgroundColor: color.rose, height: 62, borderRadius: 12 },
});
