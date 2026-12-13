import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { AdminOrder, OrderUpdateInput, PaymentStatus } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { DatePickerSheet } from '../../ui/DatePickerSheet';
import { Icon } from '../../ui/Icon';
import { Field } from '../../ui/Shop';
import { formatDueDate } from '../guest/preview';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { PaymentFields } from './PaymentFields';
import { isCalendarDate } from './validation';

type Props = {
  open: boolean;
  order: AdminOrder | undefined;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSave: (input: OrderUpdateInput) => Promise<void>;
  onResetError: () => void;
};

/**
 * Bottom sheet for editing an order's due date, tailoring notes, and payment details.
 */
export function EditOrderSheet({ open, order, pending, error, onClose, onSave, onResetError }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const [fulfillmentDate, setFulfillmentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paymentMode, setPaymentMode] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const dateTrigger = useRef<ComponentRef<typeof Pressable>>(null);

  useEffect(() => {
    if (open && order) {
      setFulfillmentDate(order.fulfillmentDate);
      setNotes(order.notes);
      setPaymentStatus(order.paymentStatus);
      setPaymentMode(order.paymentMode);
      setSubmitted(false);
      onResetError();
    }
  }, [open, order, onResetError]);

  const invalidDate = (submitted && !isCalendarDate(fulfillmentDate.trim())) || hasServerFieldError(error, 'fulfillmentDate');

  function handleSave() {
    setSubmitted(true);
    if (!isCalendarDate(fulfillmentDate.trim())) {
      setDatePickerOpen(true);
      return;
    }
    void onSave({
      fulfillmentDate: fulfillmentDate.trim(),
      notes: notes.trim(),
      paymentStatus,
      paymentMode: paymentMode.trim(),
    });
  }

  return (
    <>
      <BottomSheet
        open={open}
        title={t('editOrder')}
        onClose={() => { if (!pending) onClose(); }}
        dismissDisabled={pending}
        keyboardAvoiding
      >
        <View style={styles.form}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('dueField')}</Text>
            <Pressable
              ref={dateTrigger}
              accessibilityRole="button"
              disabled={pending}
              onPress={() => setDatePickerOpen(true)}
              style={styles.selector(invalidDate)}
            >
              <View style={styles.selectorLeft}>
                <View style={styles.selectorIcon}>
                  <Icon name="calendar" tint={theme.colors.primary} size={17} />
                </View>
                <Text numberOfLines={1} style={fulfillmentDate ? styles.selectorValue : styles.selectorPlaceholder}>
                  {fulfillmentDate ? formatDueDate(fulfillmentDate, locale) : t('dueField')}
                </Text>
              </View>
              <Icon name="chevronDown" tint={theme.colors.textMuted} size={16} />
            </Pressable>
            {invalidDate && <Text accessibilityRole="alert" style={styles.errorText}>{t('invalidDate')}</Text>}
          </View>

          <Field
            label={t('notes')}
            value={notes}
            onChangeText={(value) => { setNotes(value); onResetError(); }}
            multiline
            maxLength={2000}
            error={hasServerFieldError(error, 'notes') ? t('requestInvalid') : undefined}
            editable={!pending}
          />

          <PaymentFields
            paymentStatus={paymentStatus}
            paymentMode={paymentMode}
            onChangeStatus={(value) => { setPaymentStatus(value); onResetError(); }}
            onChangeMode={(value) => { setPaymentMode(value); onResetError(); }}
            disabled={pending}
            statusError={hasServerFieldError(error, 'paymentStatus') ? t('requestInvalid') : undefined}
            modeError={hasServerFieldError(error, 'paymentMode') ? t('requestInvalid') : undefined}
          />

          <ApiFeedback error={error} />

          <Button icon="check" onPress={handleSave} disabled={pending}>
            {t(pending ? 'saving' : 'save')}
          </Button>
        </View>
      </BottomSheet>

      <DatePickerSheet
        open={datePickerOpen}
        value={fulfillmentDate}
        title={t('fulfillmentLabel')}
        onClose={() => setDatePickerOpen(false)}
        onSelect={(iso) => {
          setFulfillmentDate(iso);
          onResetError();
        }}
        returnFocusRef={dateTrigger}
      />
    </>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      form: { gap: r.ms(12) },
      fieldGroup: { gap: r.ms(4) },
      fieldLabel: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      selectorBase: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
      },
      selectorLeft: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      selectorIcon: {
        width: r.ms(32),
        height: r.ms(32),
        borderRadius: r.ms(10),
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      selectorValue: { fontSize: r.fs(14), fontWeight: '600', color: theme.colors.text },
      selectorPlaceholder: { fontSize: r.fs(14), color: theme.colors.textMuted },
      pressed: { opacity: 0.85 },
    });
    return {
      form: sheet.form,
      fieldGroup: sheet.fieldGroup,
      fieldLabel: sheet.fieldLabel,
      selector: (invalid: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: invalid ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
      selectorLeft: sheet.selectorLeft,
      selectorIcon: sheet.selectorIcon,
      selectorValue: sheet.selectorValue,
      selectorPlaceholder: sheet.selectorPlaceholder,
      errorText: theme.styles.text.danger,
    };
  }, [theme, r]);
}
