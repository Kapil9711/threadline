import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Customer } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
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
  const { theme } = useTheme();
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
      footer={customer && (canEdit || canDelete || update.error || remove.error) ? (
        <View style={styles.footerWrap}>
          <ApiFeedback error={update.error ?? remove.error} />
          {(canEdit || canDelete) && (
            <View style={styles.footerRow}>
              {canDelete && (
                <View style={styles.footerButtonSlot}>
                  <Button kind="danger" icon="close" disabled={busy} onPress={() => setConfirmDelete(true)}>
                    {t('deleteAction')}
                  </Button>
                </View>
              )}
              {canEdit && (
                <View style={styles.footerButtonSlot}>
                  <Button icon="check" onPress={() => void saveChanges()} disabled={busy}>
                    {t(update.isPending ? 'saving' : 'save')}
                  </Button>
                </View>
              )}
            </View>
          )}
        </View>
      ) : undefined}
    >
      {customer && (
        <View style={styles.form}>
          <View style={styles.heroCard}>
            <View style={styles.heroLeft}>
              <View aria-hidden style={styles.heroIconBadge}>
                <Icon name="customers" size={18} tint={theme.colors.primary} />
              </View>
              <View style={styles.heroCopy}>
                <Text numberOfLines={1} style={styles.heroTitle}>
                  {draft.name.trim() || customer.name}
                </Text>
                <Text numberOfLines={1} style={styles.heroSubtitle}>
                  {draft.phone.trim() || customer.phone}
                </Text>
              </View>
            </View>
            {typeof customer.srno === 'number' && (
              <View style={styles.srnoBadge}>
                <Text style={styles.srnoValue}>#{numberFormat.format(customer.srno)}</Text>
              </View>
            )}
          </View>

          <View style={styles.sectionCard}>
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
              placeholder="9876543210"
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
          </View>

          <View style={[styles.verifyRow, draft.verified && styles.verifyRowActive]}>
            <View aria-hidden style={[styles.verifyIconBadge, draft.verified && styles.verifyIconBadgeActive]}>
              <Icon name={draft.verified ? 'check' : 'clock'} size={16} tint={theme.colors.primary} />
            </View>
            <View style={styles.verifyText}>
              <View style={styles.verifyTitleRow}>
                <Text style={styles.verifyTitle}>{t('customerVerification')}</Text>
                <View style={[styles.statusPill, draft.verified && styles.statusPillActive]}>
                  <Text style={styles.statusPillText}>
                    {t(draft.verified ? 'verifiedCustomer' : 'unverifiedCustomer')}
                  </Text>
                </View>
              </View>
              <Text style={styles.verifyHelp}>{t('customerVerificationHelp')}</Text>
            </View>
            <Switch
              value={draft.verified}
              onValueChange={(next) => { setDraft({ ...draft, verified: next }); update.reset(); }}
              disabled={!canEdit || busy}
              accessibilityLabel={t('customerVerification')}
            />
          </View>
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
    footerWrap: { gap: r.ms(8) },
    footerRow: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10) },
    footerButtonSlot: { flex: 1 },
    heroCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: r.ms(10),
      padding: r.ms(12),
      borderRadius: r.ms(16),
      backgroundColor: theme.isDark ? theme.colors.background : '#F8F2E7',
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    heroLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(10),
      flex: 1,
      minWidth: 0,
    },
    heroIconBadge: {
      width: r.ms(38),
      height: r.ms(38),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
    },
    heroCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
    heroTitle: { fontSize: r.fs(15), fontWeight: '700', color: theme.colors.text },
    heroSubtitle: { fontSize: r.fs(11.5), color: theme.colors.textMuted },
    sectionCard: {
      gap: r.ms(12),
      padding: r.ms(14),
      borderRadius: r.ms(16),
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    srnoBadge: {
      paddingHorizontal: r.ms(11),
      paddingVertical: r.ms(5),
      borderRadius: 999,
      backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    srnoValue: {
      fontSize: r.fs(13),
      fontWeight: '700',
      color: theme.colors.primary,
      fontVariant: ['tabular-nums'],
    },
    verifyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(10),
      paddingVertical: r.ms(12),
      paddingHorizontal: r.ms(12),
      borderRadius: r.ms(16),
      backgroundColor: theme.colors.background,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    verifyRowActive: {
      backgroundColor: theme.isDark ? theme.colors.surface : '#F8F2E7',
      borderColor: theme.isDark ? theme.colors.border : 'rgba(73, 37, 63, 0.22)',
    },
    verifyIconBadge: {
      width: r.ms(34),
      height: r.ms(34),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
    },
    verifyIconBadgeActive: {
      backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
    },
    verifyText: { flex: 1, gap: r.ms(3) },
    verifyTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(6),
      flexWrap: 'wrap',
    },
    verifyTitle: { fontSize: r.fs(13), fontWeight: '700', color: theme.colors.text },
    statusPill: {
      paddingHorizontal: r.ms(7),
      paddingVertical: r.ms(1),
      borderRadius: 999,
      backgroundColor: theme.colors.dangerSurface,
    },
    statusPillActive: {
      backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
    },
    statusPillText: {
      fontSize: r.fs(10),
      fontWeight: '700',
      color: theme.colors.text,
    },
    verifyHelp: { fontSize: r.fs(11.5), color: theme.colors.textMuted },
  }), [theme, r]);
}
