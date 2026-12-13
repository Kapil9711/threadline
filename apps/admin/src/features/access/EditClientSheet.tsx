import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Client } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { useDeleteClient, useRoles, useUpdateClient } from './queries';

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
  const [roleId, setRoleId] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const labelRef = useRef<ComponentRef<typeof TextInput>>(null);
  const mobileRef = useRef<ComponentRef<typeof TextInput>>(null);

  const roles = useRoles();
  const update = useUpdateClient();
  const remove = useDeleteClient();
  const busy = update.isPending || remove.isPending;

  useEffect(() => {
    if (client) {
      setName(client.name);
      setLabelName(client.labelName);
      setMobileNumber(client.mobileNumber);
      setRoleId(client.roleId);
      setSubmitted(false);
      setConfirmDelete(false);
      update.reset();
      remove.reset();
    }
  }, [client, update.reset, remove.reset]);

  const nameInvalid = submitted && !name.trim();
  const labelInvalid = submitted && !labelName.trim();
  const mobileInvalid = submitted && mobileNumber.replace(/\D/g, '').length < 7;

  async function saveChanges() {
    if (!client || busy) return;
    setSubmitted(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    if (!labelName.trim()) {
      labelRef.current?.focus();
      return;
    }
    if (mobileNumber.replace(/\D/g, '').length < 7) {
      mobileRef.current?.focus();
      return;
    }
    try {
      await update.mutateAsync({
        id: client.id,
        input: {
          name: name.trim(),
          labelName: labelName.trim(),
          mobileNumber: mobileNumber.trim(),
          roleId,
        },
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
    <BottomSheet
      open={!!client}
      title={t('editClient')}
      onClose={() => { if (!busy) onClose(); }}
      dismissDisabled={busy}
      keyboardAvoiding
    >
      {client && (
        <View style={styles.form}>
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
            onChangeText={(text) => { setMobileNumber(text); update.reset(); }}
            error={mobileInvalid || hasServerFieldError(update.error, 'mobileNumber') ? t('invalidPhone') : undefined}
            keyboardType="phone-pad"
            maxLength={32}
            editable={!busy}
          />

          <View style={styles.roleGroup}>
            <Text style={styles.roleLabel}>{t('roleLabel')}</Text>
            <View style={styles.roleChips}>
              {(roles.data ?? []).map((role) => {
                const selected = role.id === roleId;
                return (
                  <Pressable
                    key={role.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    disabled={busy}
                    onPress={() => { setRoleId(role.id); update.reset(); }}
                    style={styles.roleChip(selected)}
                  >
                    {selected && <Icon name="check" size={14} tint={theme.isDark ? '#211820' : theme.colors.white} />}
                    <Text style={styles.roleChipText(selected)}>{role.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <ApiFeedback error={update.error ?? remove.error} />

          <Button icon="check" onPress={() => void saveChanges()} disabled={busy}>
            {t(update.isPending ? 'saving' : 'save')}
          </Button>
          <Button kind="danger" icon="close" onPress={() => setConfirmDelete(true)} disabled={busy}>
            {t('deleteAction')}
          </Button>
        </View>
      )}

      <ConfirmModal
        open={!!client && confirmDelete}
        title={t('deleteClientTitle')}
        message={client ? t('deleteClientConfirm', { name: client.labelName || client.name }) : ''}
        confirmLabel={t('deleteAction')}
        busy={remove.isPending}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      form: { gap: r.ms(12) },
      roleGroup: { gap: r.ms(6) },
      roleLabel: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      roleChips: { flexDirection: 'row', flexWrap: 'wrap', gap: r.ms(8) },
      chipBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(999),
        borderWidth: 1,
      },
      pressed: { opacity: 0.8 },
    });
    return {
      form: sheet.form,
      roleGroup: sheet.roleGroup,
      roleLabel: sheet.roleLabel,
      roleChips: sheet.roleChips,
      roleChip: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.chipBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      roleChipText: (selected: boolean) => ({
        fontSize: r.fs(12.5),
        fontWeight: '600' as const,
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.text,
      }),
    };
  }, [theme, r]);
}
