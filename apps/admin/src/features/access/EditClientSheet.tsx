import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Client } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { buildClientUpdateInput, validateClientEdit } from './client-form';
import { useDeleteClient, useRoles, useUpdateClient } from './queries';
import { RoleFormSheet } from './RoleFormSheet';
import { RolePickerSheet } from './RolePickerSheet';

type Props = {
  client: Client | null;
  onClose: () => void;
};

/**
 * Bottom sheet for editing a client's details/role or deleting a client with confirmation.
 */
export function EditClientSheet({ client, onClose }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const [name, setName] = useState('');
  const [labelName, setLabelName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [roleSheetMode, setRoleSheetMode] = useState<'none' | 'pick' | 'create'>('none');
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const labelRef = useRef<ComponentRef<typeof TextInput>>(null);
  const mobileRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const roles = useRoles();
  const update = useUpdateClient();
  const remove = useDeleteClient();
  const busy = update.isPending || remove.isPending;

  useEffect(() => {
    if (client) {
      setName(client.name);
      setLabelName(client.labelName);
      setMobileNumber(client.mobileNumber);
      setEmail(client.email);
      setPassword('');
      setRoleId(client.roleId);
      setSubmitted(false);
      setConfirmDelete(false);
      setRoleSheetMode('none');
      update.reset();
      remove.reset();
    }
  }, [client, update.reset, remove.reset]);

  const selectedRole = (roles.data ?? []).find((role) => role.id === roleId);
  const validation = validateClientEdit({ name, labelName, mobileNumber, email, password, roleId });
  const nameInvalid = submitted && validation.nameInvalid;
  const labelInvalid = submitted && validation.labelInvalid;
  const mobileInvalid = submitted && validation.mobileInvalid;
  const emailInvalid = submitted && validation.emailInvalid;
  const passwordInvalid = submitted && validation.passwordInvalid;
  const roleInvalid = submitted && validation.roleInvalid;

  async function saveChanges() {
    if (!client || busy) return;
    setSubmitted(true);
    const focusMap = {
      name: nameRef,
      labelName: labelRef,
      mobileNumber: mobileRef,
      email: emailRef,
      password: passwordRef,
    } as const;
    if (validation.firstInvalidField) {
      if (validation.firstInvalidField !== 'roleId') {
        focusMap[validation.firstInvalidField].current?.focus();
      }
      return;
    }
    try {
      await update.mutateAsync({
        id: client.id,
        input: buildClientUpdateInput({ name, labelName, mobileNumber, email, password, roleId }),
      });
      onClose();
    } catch {
      // Displayed via update.error
    }
  }

  async function confirmRemove() {
    if (!client || busy) return;
    try {
      await remove.mutateAsync(client.id);
      setConfirmDelete(false);
      onClose();
    } catch {
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <BottomSheet
        open={!!client && roleSheetMode === 'none'}
        title={t('editClient')}
        onClose={() => { if (!busy) onClose(); }}
        dismissDisabled={busy}
        keyboardAvoiding
        footer={client ? (
          <View style={styles.footerWrap}>
            <ApiFeedback error={update.error ?? remove.error} />
            <View style={styles.footerRow}>
              <View style={styles.footerButtonSlot}>
                <Button kind="danger" icon="close" onPress={() => setConfirmDelete(true)} disabled={busy}>
                  {t('deleteAction')}
                </Button>
              </View>
              <View style={styles.footerButtonSlot}>
                <Button icon="check" onPress={() => void saveChanges()} disabled={busy}>
                  {t(update.isPending ? 'saving' : 'save')}
                </Button>
              </View>
            </View>
          </View>
        ) : undefined}
      >
        {client && (
          <View style={styles.form}>
            <View style={styles.heroCard}>
              <View aria-hidden style={styles.heroIconBadge}>
                <Icon name="store" size={18} tint={theme.colors.primary} />
              </View>
              <View style={styles.heroCopy}>
                <Text numberOfLines={1} style={styles.heroTitle}>
                  {labelName.trim() || name.trim() || client.name}
                </Text>
                <Text numberOfLines={1} style={styles.heroSubtitle}>
                  {email.trim() || client.email}
                </Text>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Field
                ref={nameRef}
                label={t('clientNameLabel')}
                value={name}
                onChangeText={(text) => { setName(text); update.reset(); }}
                error={nameInvalid || hasServerFieldError(update.error, 'name') ? t('requiredField') : undefined}
                maxLength={120}
                editable={!busy}
              />
              <Field
                ref={labelRef}
                label={t('clientLabelName')}
                value={labelName}
                onChangeText={(text) => { setLabelName(text); update.reset(); }}
                error={labelInvalid || hasServerFieldError(update.error, 'labelName') ? t('requiredField') : undefined}
                maxLength={80}
                editable={!busy}
              />
              <Field
                ref={mobileRef}
                label={t('phoneNumber')}
                value={mobileNumber}
                onChangeText={(text) => { setMobileNumber(text.replace(/\D/g, '').slice(0, 10)); update.reset(); }}
                placeholder="9876543210"
                error={mobileInvalid || hasServerFieldError(update.error, 'mobileNumber') ? t('invalidPhone') : undefined}
                keyboardType="phone-pad"
                maxLength={10}
                editable={!busy}
              />
            </View>

            <View style={styles.sectionCard}>
              <Field
                ref={emailRef}
                label={t('email')}
                value={email}
                onChangeText={(text) => { setEmail(text); update.reset(); }}
                error={emailInvalid || hasServerFieldError(update.error, 'email') ? t('invalidEmail') : undefined}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={254}
                editable={!busy}
              />
              <Field
                ref={passwordRef}
                label={t('password')}
                value={password}
                onChangeText={(text) => { setPassword(text); update.reset(); }}
                error={passwordInvalid || hasServerFieldError(update.error, 'password') ? t('passwordMin8') : undefined}
                secureTextEntry
                placeholder="••••••••"
                maxLength={128}
                editable={!busy}
              />

              <View style={styles.roleGroup}>
                <Text style={styles.roleLabel}>{t('roleLabel')}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('selectRole')}
                  disabled={busy}
                  onPress={() => setRoleSheetMode('pick')}
                  style={styles.selector(roleInvalid || hasServerFieldError(update.error, 'roleId'))}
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
                {(roleInvalid || hasServerFieldError(update.error, 'roleId')) && (
                  <Text accessibilityRole="alert" style={styles.error}>{t('requiredField')}</Text>
                )}
              </View>
            </View>
          </View>
        )}
      </BottomSheet>

      <RolePickerSheet
        open={!!client && roleSheetMode === 'pick'}
        selectedRoleId={roleId}
        onSelect={(role) => {
          setRoleId(role.id);
          update.reset();
          setRoleSheetMode('none');
        }}
        onCreateRole={() => setRoleSheetMode('create')}
        onClose={() => setRoleSheetMode('none')}
      />

      <RoleFormSheet
        open={!!client && roleSheetMode === 'create'}
        role={null}
        onCreated={(created) => {
          setRoleId(created.id);
          update.reset();
          setRoleSheetMode('none');
        }}
        onClose={() => setRoleSheetMode('pick')}
      />

      <ConfirmModal
        open={!!client && confirmDelete}
        title={t('deleteClientTitle')}
        message={client ? t('deleteClientConfirm', { name: client.labelName || client.name }) : ''}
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
        borderWidth: 1,
        backgroundColor: theme.colors.background,
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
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
      selectorValue: { flex: 1, fontSize: r.fs(14), color: theme.colors.text, fontWeight: '600' },
      selectorPlaceholder: { flex: 1, fontSize: r.fs(14), color: theme.colors.textMuted },
      error: { fontSize: r.fs(12), color: theme.colors.danger },
      footerWrap: { gap: r.ms(8) },
      footerRow: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10) },
      footerButtonSlot: { flex: 1 },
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
      error: sheet.error,
      footerWrap: sheet.footerWrap,
      footerRow: sheet.footerRow,
      footerButtonSlot: sheet.footerButtonSlot,
      selector: (invalid: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: invalid ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
    };
  }, [theme, r]);
}
