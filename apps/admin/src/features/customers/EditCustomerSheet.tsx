import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Customer } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { useDeleteCustomer, useUpdateCustomer } from './queries';
import { validateCustomer } from './validation';

type Props = {
  customer: Customer | null;
  canEdit: boolean;
  canDelete: boolean;
  onClose: () => void;
};

/**
 * Bottom sheet for editing or deleting an existing customer.
 */
export function EditCustomerSheet({ customer, canEdit, canDelete, onClose }: Props) {
  const styles = useStyles();
  const { t, language } = usePreferences();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language], { useGrouping: false }), [language]);
  const [draft, setDraft] = useState({ name: '', phone: '', address: '', verified: false });
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const name = useRef<ComponentRef<typeof TextInput>>(null);
  const phone = useRef<ComponentRef<typeof TextInput>>(null);
  const update = useUpdateCustomer();
  const remove = useDeleteCustomer();
  const busy = update.isPending || remove.isPending;
  const { value, errors } = validateCustomer(draft);

  useEffect(() => {
    if (customer) {
      setDraft({ name: customer.name, phone: customer.phone, address: customer.address, verified: Boolean(customer.verified) });
      setSubmitted(false);
      setConfirmDelete(false);
      update.reset();
      remove.reset();
    }
  }, [customer, update.reset, remove.reset]);

  function handleClose() {
    if (!busy) onClose();
  }

  async function saveChanges() {
    if (!customer || !canEdit) return;
    setSubmitted(true);
    if (errors.name) {
      name.current?.focus();
      return;
    }
    if (errors.phone) {
      phone.current?.focus();
      return;
    }
    try {
      await update.mutateAsync({ id: customer.id, input: { ...value, verified: draft.verified } });
      onClose();
    } catch {
      // Displayed via update.error
    }
  }

  async function confirmRemove() {
    if (!customer || !canDelete) return;
    try {
      await remove.mutateAsync(customer.id);
      setConfirmDelete(false);
      onClose();
    } catch {
      setConfirmDelete(false);
    }
  }

  return (
    <BottomSheet
      open={!!customer}
      title={customer?.name ?? t('customer')}
      onClose={handleClose}
      dismissDisabled={busy}
      keyboardAvoiding
    >
      {customer && (
        <View style={styles.form}>
          {typeof customer.srno === 'number' && (
            <View style={styles.srnoRow}>
              <Text style={styles.srnoLabel}>{t('serialNumber')}</Text>
              <View style={styles.srnoBadge}>
                <Text style={styles.srnoValue}>#{numberFormat.format(customer.srno)}</Text>
              </View>
            </View>
          )}
          <Field
            ref={name}
            label={t('customerName')}
            error={submitted && errors.name ? t('requiredField') : hasServerFieldError(update.error, 'name') ? t('requestInvalid') : undefined}
            value={draft.name}
            onChangeText={(text) => { setDraft({ ...draft, name: text }); update.reset(); }}
            maxLength={120}
            editable={canEdit && !busy}
          />
          <Field
            ref={phone}
            label={t('phoneNumber')}
            error={(submitted && errors.phone) || hasServerFieldError(update.error, 'phone') ? t('invalidPhone') : undefined}
            value={draft.phone}
            onChangeText={(text) => { setDraft({ ...draft, phone: text.replace(/\D/g, '').slice(0, 10) }); update.reset(); }}
            maxLength={10}
            keyboardType="phone-pad"
            editable={canEdit && !busy}
          />
          <Field
            label={t('address')}
            error={hasServerFieldError(update.error, 'address') ? t('requestInvalid') : undefined}
            value={draft.address}
            onChangeText={(text) => { setDraft({ ...draft, address: text }); update.reset(); }}
            multiline
            maxLength={500}
            editable={canEdit && !busy}
          />
          <View style={styles.verifyRow}>
            <View style={styles.verifyText}>
              <Text style={styles.verifyTitle}>{t('customerVerification')}</Text>
              <Text style={styles.verifyHelp}>{t('customerVerificationHelp')}</Text>
            </View>
            <Switch
              value={draft.verified}
              onValueChange={(next) => { setDraft({ ...draft, verified: next }); update.reset(); }}
              disabled={!canEdit || busy}
              accessibilityLabel={t('customerVerification')}
            />
          </View>
          <ApiFeedback error={update.error ?? remove.error} />
          {canEdit && (
            <Button icon="check" onPress={() => void saveChanges()} disabled={busy}>
              {t(update.isPending ? 'saving' : 'save')}
            </Button>
          )}
          {canDelete && (
            <Button kind="danger" icon="close" disabled={busy} onPress={() => setConfirmDelete(true)}>
              {t('deleteAction')}
            </Button>
          )}
        </View>
      )}
      <ConfirmModal
        open={!!customer && confirmDelete}
        title={t('deleteCustomerTitle')}
        message={customer ? t('deleteCustomerConfirm', { name: customer.name }) : ''}
        confirmLabel={t('deleteAction')}
        busy={remove.isPending}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setConfirmDelete(false)}
      />
      <LoadingModal
        open={busy}
        title={t(remove.isPending ? 'deletingRecordTitle' : 'savingChangesTitle')}
        message={t('pleaseWait')}
      />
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
