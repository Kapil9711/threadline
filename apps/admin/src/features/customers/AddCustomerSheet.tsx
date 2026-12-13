import { type ComponentRef, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import type { Pressable, TextInput } from 'react-native';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Customer } from '../../api/types';
import { useSubmission } from '../../api/use-submit';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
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
  const { theme } = useTheme();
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
        <View style={styles.successWrap}>
          <View style={styles.successCard}>
            <View aria-hidden style={styles.successIconBadge}>
              <Icon name="check" size={26} tint={theme.colors.primary} />
            </View>
            <Text style={styles.successTitle}>{t('customerSaved')}</Text>
            <Text style={styles.successName}>{mutation.data.name}</Text>
            {typeof mutation.data.srno === 'number' && (
              <View style={styles.srnoBadge}>
                <Text style={styles.srnoValue}>
                  {`${t('serialNumber')} #${numberFormat.format(mutation.data.srno)}`}
                </Text>
              </View>
            )}
          </View>
          <Button icon="check" onPress={handleClose}>{t('done')}</Button>
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.heroCard}>
            <View style={styles.heroLeft}>
              <View aria-hidden style={styles.heroIconBadge}>
                <Icon name="customers" size={18} tint={theme.colors.primary} />
              </View>
              <View style={styles.heroCopy}>
                <Text numberOfLines={1} style={styles.heroTitle}>
                  {draft.name.trim() || t('newCustomer')}
                </Text>
                <Text numberOfLines={2} style={styles.heroSubtitle}>
                  {t('addCustomerHelp')}
                </Text>
              </View>
            </View>
            <View style={styles.srnoBadge}>
              <Text style={styles.srnoValue}>
                {nextSrno.data ? `#${numberFormat.format(nextSrno.data)}` : '—'}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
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
              placeholder="9876543210"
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
    successWrap: { gap: r.ms(14) },
    successCard: {
      alignItems: 'center',
      paddingVertical: r.ms(24),
      paddingHorizontal: r.ms(16),
      borderRadius: r.ms(16),
      backgroundColor: theme.isDark ? theme.colors.background : '#F8F2E7',
      borderWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(8),
    },
    successIconBadge: {
      width: r.ms(52),
      height: r.ms(52),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.readySurface,
    },
    successTitle: {
      fontSize: r.fs(16),
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    successName: {
      fontSize: r.fs(14),
      fontWeight: '600',
      color: theme.colors.textMuted,
    },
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
