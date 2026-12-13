import { type ComponentRef, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import type { Pressable, TextInput } from 'react-native';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Customer } from '../../api/types';
import { useSubmission } from '../../api/use-submit';
import { ApiFeedback, EmptyState, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { useCreateCustomer, useNextCustomerSrno } from './queries';
import { validateCustomer } from './validation';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (customer: Customer) => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

/**
 * Modal bottom sheet for creating a customer with optional address and live per-client Sr. No. preview.
 */
export function AddCustomerSheet({ open, onClose, onCreated, returnFocusRef }: Props) {
  const styles = useStyles();
  const { t, language } = usePreferences();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language], { useGrouping: false }), [language]);
  const [draft, setDraft] = useState({ name: '', phone: '', address: '', verified: true });
  const [submitted, setSubmitted] = useState(false);
  const name = useRef<ComponentRef<typeof TextInput>>(null);
  const phone = useRef<ComponentRef<typeof TextInput>>(null);
  const nextSrno = useNextCustomerSrno(open);
  const mutation = useCreateCustomer();
  const save = useSubmission(mutation.mutateAsync);
  const { value, errors } = validateCustomer(draft);

  useEffect(() => {
    if (!open) {
      setDraft({ name: '', phone: '', address: '', verified: true });
      setSubmitted(false);
      mutation.reset();
    }
  }, [open, mutation.reset]);

  useEffect(() => {
    if (open && mutation.isSuccess && mutation.data && onCreated) {
      onCreated(mutation.data);
      onClose();
    }
  }, [open, mutation.isSuccess, mutation.data, onCreated, onClose]);

  function submit() {
    setSubmitted(true);
    if (errors.name) {
      name.current?.focus();
      return;
    }
    if (errors.phone) {
      phone.current?.focus();
      return;
    }
    void save({ ...value, verified: draft.verified });
  }

  function handleClose() {
    if (!mutation.isPending) onClose();
  }

  return (
    <BottomSheet
      open={open}
      title={t('newCustomer')}
      onClose={handleClose}
      dismissDisabled={mutation.isPending}
      keyboardAvoiding
      returnFocusRef={returnFocusRef}
    >
      {mutation.isSuccess ? (
        <View style={styles.form}>
          <EmptyState>
            {t('customerSaved')}
            {typeof mutation.data.srno === 'number'
              ? ` (${t('serialNumber')} ${numberFormat.format(mutation.data.srno)})`
              : ''}
          </EmptyState>
          <Button onPress={handleClose}>{t('done')}</Button>
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.srnoRow}>
            <Text style={styles.srnoLabel}>{t('serialNumber')}</Text>
            <View style={styles.srnoBadge}>
              <Text style={styles.srnoValue}>
                {nextSrno.data ? `#${numberFormat.format(nextSrno.data)}` : '—'}
              </Text>
            </View>
          </View>
          <Field
            ref={name}
            label={t('customerName')}
            error={submitted && errors.name ? t('requiredField') : hasServerFieldError(mutation.error, 'name') ? t('requestInvalid') : undefined}
            value={draft.name}
            onChangeText={(text) => { setDraft({ ...draft, name: text }); mutation.reset(); }}
            maxLength={120}
            editable={!mutation.isPending}
          />
          <Field
            ref={phone}
            label={t('phoneNumber')}
            error={(submitted && errors.phone) || hasServerFieldError(mutation.error, 'phone') ? t('invalidPhone') : undefined}
            value={draft.phone}
            onChangeText={(text) => { setDraft({ ...draft, phone: text.replace(/\D/g, '').slice(0, 10) }); mutation.reset(); }}
            maxLength={10}
            keyboardType="phone-pad"
            editable={!mutation.isPending}
          />
          <Field
            label={t('address')}
            error={hasServerFieldError(mutation.error, 'address') ? t('requestInvalid') : undefined}
            value={draft.address}
            onChangeText={(text) => { setDraft({ ...draft, address: text }); mutation.reset(); }}
            multiline
            maxLength={500}
            editable={!mutation.isPending}
          />
          <View style={styles.verifyRow}>
            <View style={styles.verifyText}>
              <Text style={styles.verifyTitle}>{t('customerVerification')}</Text>
              <Text style={styles.verifyHelp}>{t('customerVerificationHelp')}</Text>
            </View>
            <Switch
              value={draft.verified}
              onValueChange={(next) => { setDraft({ ...draft, verified: next }); mutation.reset(); }}
              disabled={mutation.isPending}
              accessibilityLabel={t('customerVerification')}
            />
          </View>
          <ApiFeedback error={mutation.error} />
          <Button icon="check" onPress={submit} disabled={mutation.isPending}>
            {t(mutation.isPending ? 'saving' : 'saveCustomer')}
          </Button>
        </View>
      )}
      <LoadingModal open={mutation.isPending} title={t('savingChangesTitle')} message={t('pleaseWait')} />
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    form: { gap: r.ms(12) },
    srnoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: r.ms(8),
      paddingHorizontal: r.ms(12),
      borderRadius: r.ms(12),
      backgroundColor: theme.colors.background,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    srnoLabel: {
      fontSize: r.fs(13),
      fontWeight: '600',
      color: theme.colors.textMuted,
    },
    srnoBadge: {
      paddingHorizontal: r.ms(10),
      paddingVertical: r.ms(4),
      borderRadius: r.ms(999),
      backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
    },
    srnoValue: {
      fontSize: r.fs(14),
      fontWeight: '700',
      color: theme.colors.primary,
      fontVariant: ['tabular-nums'],
    },
    verifyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: r.ms(12),
      paddingVertical: r.ms(10),
      paddingHorizontal: r.ms(12),
      borderRadius: r.ms(12),
      backgroundColor: theme.colors.background,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    verifyText: { flex: 1, gap: r.ms(2) },
    verifyTitle: { fontSize: r.fs(13), fontWeight: '700', color: theme.colors.text },
    verifyHelp: { fontSize: r.fs(11.5), color: theme.colors.textMuted },
  }), [theme, r]);
}
