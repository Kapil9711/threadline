import { type ComponentRef, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Client } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { SuccessModal } from '../../ui/SuccessModal';
import { validateSignIn } from '../auth/validation';
import { usePreferences } from '../preferences/Provider';
import { useCreateClient, useRoles } from './queries';
import { RoleFormSheet } from './RoleFormSheet';
import { RolePickerSheet } from './RolePickerSheet';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (client: Client) => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

/**
 * Bottom sheet for creating a new shop client with contact details, credentials, and RBAC role.
 */
export function AddClientSheet({ open, onClose, onCreated, returnFocusRef }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const roles = useRoles();
  const create = useCreateClient();

  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [labelName, setLabelName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [roleSheetMode, setRoleSheetMode] = useState<'none' | 'pick' | 'create'>('none');
  const [savedClient, setSavedClient] = useState<Client | null>(null);

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const mobileRef = useRef<ComponentRef<typeof TextInput>>(null);
  const labelRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!open) {
      setName('');
      setMobileNumber('');
      setLabelName('');
      setEmail('');
      setPassword('');
      setRoleId('');
      setSubmitted(false);
      setRoleSheetMode('none');
      create.reset();
    }
  }, [open, create.reset]);

  const selectedRole = (roles.data ?? []).find((item) => item.id === roleId);
  const emailInvalid = validateSignIn(email.trim(), password).email;
  const mobileInvalid = !/^\d{10}$/.test(mobileNumber.trim());
  const trimmedPassword = password.trim();

  async function submit() {
    if (create.isPending) return;
    setSubmitted(true);
    if (!name.trim()) return nameRef.current?.focus();
    if (mobileInvalid) return mobileRef.current?.focus();
    if (!labelName.trim()) return labelRef.current?.focus();
    if (emailInvalid) return emailRef.current?.focus();
    if (trimmedPassword.length < 8) return passwordRef.current?.focus();
    if (!roleId) return setRoleSheetMode('pick');
    try {
      const created = await create.mutateAsync({
        name: name.trim(),
        mobileNumber: mobileNumber.trim(),
        labelName: labelName.trim(),
        email: email.trim().toLowerCase(),
        password: trimmedPassword,
        roleId,
      });
      setSavedClient(created);
      onClose();
    } catch {
      // Displayed via create.error
    }
  }

  return (
    <>
      <BottomSheet
        open={open && roleSheetMode === 'none'}
        title={t('newClient')}
        onClose={() => { if (!create.isPending) onClose(); }}
        dismissDisabled={create.isPending}
        keyboardAvoiding
        returnFocusRef={returnFocusRef}
      >
        <View style={styles.form}>
          <View style={styles.heroCard}>
            <View aria-hidden style={styles.heroIconBadge}>
              <Icon name="store" size={18} tint={theme.colors.primary} />
            </View>
            <View style={styles.heroCopy}>
              <Text numberOfLines={1} style={styles.heroTitle}>
                {labelName.trim() || name.trim() || t('newClient')}
              </Text>
              <Text numberOfLines={2} style={styles.heroSubtitle}>
                {email.trim() || t('clientsHelp')}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Field
              ref={nameRef}
              label={t('customerName')}
              value={name}
              onChangeText={(v) => { setName(v); create.reset(); }}
              maxLength={120}
              error={submitted && !name.trim() ? t('requiredField') : undefined}
              editable={!create.isPending}
            />
            <Field
              ref={mobileRef}
              label={t('mobileNumber')}
              value={mobileNumber}
              onChangeText={(v) => { setMobileNumber(v.replace(/\D/g, '').slice(0, 10)); create.reset(); }}
              placeholder="9876543210"
              keyboardType="phone-pad"
              maxLength={10}
              error={(submitted && mobileInvalid) || hasServerFieldError(create.error, 'mobileNumber') ? t('invalidPhone') : undefined}
              editable={!create.isPending}
            />
            <Field
              ref={labelRef}
              label={t('labelName')}
              value={labelName}
              onChangeText={(v) => { setLabelName(v); create.reset(); }}
              maxLength={80}
              error={submitted && !labelName.trim() ? t('requiredField') : undefined}
              editable={!create.isPending}
            />
          </View>

          <View style={styles.sectionCard}>
            <Field
              ref={emailRef}
              label={t('email')}
              value={email}
              onChangeText={(v) => { setEmail(v); create.reset(); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={254}
              error={(submitted && emailInvalid) || hasServerFieldError(create.error, 'email') ? t('invalidEmail') : undefined}
              editable={!create.isPending}
            />
            <Field
              ref={passwordRef}
              label={t('password')}
              value={password}
              onChangeText={(v) => { setPassword(v); create.reset(); }}
              secureTextEntry
              maxLength={128}
              error={(submitted && trimmedPassword.length < 8) || hasServerFieldError(create.error, 'password') ? t('passwordMin8') : undefined}
              editable={!create.isPending}
            />

            <View style={styles.roleGroup}>
              <Text style={styles.roleLabel}>{t('selectRole')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('selectRole')}
                disabled={create.isPending}
                onPress={() => setRoleSheetMode('pick')}
                style={styles.selector(submitted && !roleId)}
              >
                <View style={styles.selectorLeft}>
                  <View aria-hidden style={styles.selectorIconBadge}>
                    <Icon name="settings" size={15} tint={theme.colors.primary} />
                  </View>
                  <Text numberOfLines={1} style={selectedRole ? styles.selectorValue : styles.selectorPlaceholder}>
                    {selectedRole?.name ?? t('selectRole')}
                  </Text>
                </View>
                <Icon name="chevronDown" size={16} tint={theme.colors.textMuted} />
              </Pressable>
              {submitted && !roleId && (
                <Text accessibilityRole="alert" style={styles.error}>{t('requiredField')}</Text>
              )}
            </View>
          </View>

          <ApiFeedback error={create.error} />
          <Button icon="check" onPress={() => void submit()} disabled={create.isPending}>
            {t(create.isPending ? 'saving' : 'save')}
          </Button>
        </View>
      </BottomSheet>

      <RolePickerSheet
        open={open && roleSheetMode === 'pick'}
        selectedRoleId={roleId}
        onSelect={(role) => {
          setRoleId(role.id);
          create.reset();
          setRoleSheetMode('none');
        }}
        onCreateRole={() => setRoleSheetMode('create')}
        onClose={() => setRoleSheetMode('none')}
      />

      <RoleFormSheet
        open={open && roleSheetMode === 'create'}
        role={null}
        onCreated={(created) => {
          setRoleId(created.id);
          create.reset();
          setRoleSheetMode('none');
        }}
        onClose={() => setRoleSheetMode('pick')}
      />

      <LoadingModal
        open={create.isPending}
        title={t('savingChangesTitle')}
        message={t('pleaseWait')}
      />

      <SuccessModal
        open={!!savedClient}
        title={t('clientSaved')}
        message={savedClient ? (savedClient.labelName || savedClient.name) : ''}
        actionLabel={t('done')}
        onConfirm={() => {
          const created = savedClient;
          setSavedClient(null);
          if (created) onCreated?.(created);
        }}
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
      heroCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
        padding: r.ms(12),
        borderRadius: r.ms(16),
        backgroundColor: theme.isDark ? theme.colors.background : '#F8F2E7',
        borderWidth: 1,
        borderColor: theme.colors.border,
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
      roleGroup: { gap: r.ms(6) },
      roleLabel: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      selectorBase: {
        minHeight: r.ms(48),
        borderRadius: r.ms(12),
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
      },
      selectorLeft: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10), flex: 1, minWidth: 0 },
      selectorIconBadge: {
        width: r.ms(30),
        height: r.ms(30),
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
      },
      selectorValue: { fontSize: r.fs(14), fontWeight: '600', color: theme.colors.text, flex: 1 },
      selectorPlaceholder: { fontSize: r.fs(14), color: theme.colors.textMuted, flex: 1 },
      pressed: { opacity: 0.8 },
    });
    return {
      form: sheet.form,
      heroCard: sheet.heroCard,
      heroIconBadge: sheet.heroIconBadge,
      heroCopy: sheet.heroCopy,
      heroTitle: sheet.heroTitle,
      heroSubtitle: sheet.heroSubtitle,
      sectionCard: sheet.sectionCard,
      roleGroup: sheet.roleGroup,
      roleLabel: sheet.roleLabel,
      selectorLeft: sheet.selectorLeft,
      selectorIconBadge: sheet.selectorIconBadge,
      selectorValue: sheet.selectorValue,
      selectorPlaceholder: sheet.selectorPlaceholder,
      error: theme.styles.text.danger,
      selector: (invalid: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: invalid ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
    };
  }, [theme, r]);
}
