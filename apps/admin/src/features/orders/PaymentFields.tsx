import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { paymentModeSuggestions, paymentStatuses, type PaymentStatus } from '../../api/types';
import { usePreferences } from '../preferences/Provider';
import { Button } from '../../ui/Controls';
import { Field } from '../../ui/Shop';

export const paymentStatusLabel = {
  unpaid: 'paymentUnpaid',
  partial: 'paymentPartial',
  paid: 'paymentPaid',
} as const satisfies Record<PaymentStatus, 'paymentUnpaid' | 'paymentPartial' | 'paymentPaid'>;

const modeSuggestionKeys = {
  Cash: 'paymentModeCash',
  UPI: 'paymentModeUpi',
  Card: 'paymentModeCard',
  'Bank transfer': 'paymentModeBank',
} as const satisfies Record<typeof paymentModeSuggestions[number], 'paymentModeCash' | 'paymentModeUpi' | 'paymentModeCard' | 'paymentModeBank'>;

export function PaymentFields({
  paymentStatus,
  paymentMode,
  onChangeStatus,
  onChangeMode,
  disabled,
  statusError,
  modeError,
}: {
  paymentStatus: PaymentStatus;
  paymentMode: string;
  onChangeStatus: (value: PaymentStatus) => void;
  onChangeMode: (value: string) => void;
  disabled?: boolean;
  statusError?: string;
  modeError?: string;
}) {
  const styles = useStyles();
  const { t } = usePreferences();

  return <View style={styles.container}>
    <Text style={styles.label}>{t('paymentStatus')}</Text>
    <View style={styles.chips}>
      {paymentStatuses.map((status) => (
        <Button key={status} kind="secondary" selected={paymentStatus === status} disabled={disabled}
          onPress={() => onChangeStatus(status)}>
          {t(paymentStatusLabel[status])}
        </Button>
      ))}
    </View>
    {statusError && <Text accessibilityRole="alert" style={styles.error}>{statusError}</Text>}
    <Field label={t('paymentMode')} placeholder={t('paymentModePlaceholder')} value={paymentMode}
      onChangeText={onChangeMode} maxLength={60} editable={!disabled} error={modeError} />
    <View style={styles.chips}>
      {paymentModeSuggestions.map((mode) => {
        const label = t(modeSuggestionKeys[mode]);
        return <Button key={mode} kind="secondary" selected={paymentMode.trim().toLowerCase() === label.toLowerCase() || paymentMode.trim().toLowerCase() === mode.toLowerCase()}
          disabled={disabled} onPress={() => onChangeMode(label)}>
          {label}
        </Button>;
      })}
    </View>
  </View>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      chips: { flexWrap: 'wrap' },
    });
    return {
      container: theme.styles.g2,
      label: [theme.styles.Text, theme.styles.text.strong],
      chips: [theme.styles.row, theme.styles.g2, sheet.chips],
      error: theme.styles.text.danger,
    };
  }, [theme]);
}
