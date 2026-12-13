import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature, PermissionAction, RbacRole, RolePermission } from '../../api/types';
import { ApiFeedback } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { CreateFeatureSheet } from './CreateFeatureSheet';
import { FeaturePickerSheet } from './FeaturePickerSheet';
import { useCreateRole, useDeleteRole, useFeatures, useUpdateRole } from './queries';

const actionLabel = {
  read: 'permRead',
  create: 'permCreate',
  edit: 'permEdit',
  delete: 'permDelete',
} as const satisfies Record<PermissionAction, 'permRead' | 'permCreate' | 'permEdit' | 'permDelete'>;

type Props = {
  open: boolean;
  role: RbacRole | null;
  onClose: () => void;
  onCreated?: (role: RbacRole) => void;
};

type SubSheet = 'none' | 'features' | 'createFeature';

function fullFeaturePermission(feature: Feature): RolePermission {
  return {
    featureKey: feature.key,
    read: feature.actions.includes('read'),
    create: feature.actions.includes('create'),
    edit: feature.actions.includes('edit'),
    delete: feature.actions.includes('delete'),
  };
}

/**
 * Bottom sheet for creating, editing, or deleting an RBAC role with a FeaturePickerSheet,
 * proper permission checkboxes, and automatic full-permission selection for customers.
 */
export function RoleFormSheet({ open, role, onClose, onCreated }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const features = useFeatures();
  const create = useCreateRole();
  const update = useUpdateRole();
  const remove = useDeleteRole();

  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<Record<string, RolePermission>>({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [subSheet, setSubSheet] = useState<SubSheet>('none');
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = create.isPending || update.isPending || remove.isPending;

  useEffect(() => {
    if (!open) {
      setSubSheet('none');
      return;
    }
    create.reset();
    update.reset();
    remove.reset();
    setSubmitted(false);
    setConfirmDelete(false);
    setSubSheet('none');

    if (role) {
      setName(role.name);
      const map: Record<string, RolePermission> = {};
      for (const item of role.permissions) {
        if (item.read || item.create || item.edit || item.delete) {
          map[item.featureKey] = { ...item };
        }
      }
      setPermissions(map);
    } else {
      setName('');
      const customerFeature = features.data?.find((f) => f.key === 'customers');
      setPermissions({
        customers: customerFeature
          ? fullFeaturePermission(customerFeature)
          : { featureKey: 'customers', read: true, create: true, edit: true, delete: true },
      });
    }
  }, [open, role, features.data, create.reset, update.reset, remove.reset]);

  const selectedKeys = useMemo(() => Object.keys(permissions), [permissions]);
  const selectedFeatures = useMemo(() => {
    const all = features.data ?? [];
    return all.filter((feature) => permissions[feature.key] !== undefined);
  }, [features.data, permissions]);

  function toggleFeatureInRole(feature: Feature) {
    setPermissions((prev) => {
      if (prev[feature.key] !== undefined) {
        const next = { ...prev };
        delete next[feature.key];
        return next;
      }
      return { ...prev, [feature.key]: fullFeaturePermission(feature) };
    });
  }

  function togglePermission(featureKey: string, action: PermissionAction) {
    setPermissions((prev) => {
      const current = prev[featureKey] ?? { featureKey, read: false, create: false, edit: false, delete: false };
      return { ...prev, [featureKey]: { ...current, [action]: !current[action] } };
    });
  }

  function toggleFeatureAll(featureKey: string, actions: readonly PermissionAction[]) {
    setPermissions((prev) => {
      const current = prev[featureKey] ?? { featureKey, read: false, create: false, edit: false, delete: false };
      const allSelected = actions.every((action) => current[action]);
      const next: RolePermission = { ...current };
      for (const action of actions) next[action] = !allSelected;
      return { ...prev, [featureKey]: next };
    });
  }

  async function saveRole() {
    if (busy) return;
    setSubmitted(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    const list = Object.values(permissions).filter((item) => item.read || item.create || item.edit || item.delete);
    try {
      if (role) {
        await update.mutateAsync({ id: role.id, input: { name: name.trim(), permissions: list } });
      } else {
        const created = await create.mutateAsync({ name: name.trim(), permissions: list });
        onCreated?.(created);
      }
      onClose();
    } catch {
      // Displayed via ApiFeedback
    }
  }

  async function confirmRemove() {
    if (!role || busy) return;
    try {
      await remove.mutateAsync(role.id);
      setConfirmDelete(false);
      onClose();
    } catch {
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <BottomSheet
        open={open && subSheet === 'none'}
        title={t(role ? 'editRole' : 'newRole')}
        onClose={() => { if (!busy) onClose(); }}
        dismissDisabled={busy}
        keyboardAvoiding
      >
        <View style={styles.form}>
          <Field
            ref={nameRef}
            label={t('roleName')}
            value={name}
            onChangeText={(text) => {
              setName(text);
              create.reset();
              update.reset();
            }}
            maxLength={60}
            error={submitted && !name.trim() ? t('requiredField') : undefined}
            editable={!busy}
          />

          <Button
            kind="secondary"
            icon="overview"
            disabled={busy}
            onPress={() => setSubSheet('features')}
          >
            {`${t('selectFeatures')} (${selectedFeatures.length})`}
          </Button>

          <View style={styles.featuresList}>
            {selectedFeatures.map((feature) => {
              const perm = permissions[feature.key] ?? {
                featureKey: feature.key,
                read: false,
                create: false,
                edit: false,
                delete: false,
              };
              const allChecked = feature.actions.length > 0 && feature.actions.every((action) => perm[action]);
              return (
                <View key={feature.id} style={styles.featureCard}>
                  <View style={styles.featureHeader}>
                    <Text style={styles.featureTitle}>{feature.name}</Text>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: allChecked }}
                      disabled={busy}
                      onPress={() => toggleFeatureAll(feature.key, feature.actions)}
                      style={styles.selectAllButton}
                    >
                      <View style={styles.checkbox(allChecked)}>
                        {allChecked && <Icon name="check" size={13} tint={theme.isDark ? '#211820' : theme.colors.white} />}
                      </View>
                      <Text style={styles.selectAllLabel}>{t('selectAll')}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.actionsGrid}>
                    {feature.actions.map((action) => {
                      const checked = perm[action];
                      return (
                        <Pressable
                          key={action}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          disabled={busy}
                          onPress={() => togglePermission(feature.key, action)}
                          style={styles.checkOption(checked)}
                        >
                          <View style={styles.checkbox(checked)}>
                            {checked && <Icon name="check" size={13} tint={theme.isDark ? '#211820' : theme.colors.white} />}
                          </View>
                          <Text style={styles.checkLabel(checked)}>{t(actionLabel[action])}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>

          <ApiFeedback error={create.error ?? update.error ?? remove.error} />

          <Button icon="check" onPress={() => void saveRole()} disabled={busy}>
            {t(busy ? 'saving' : 'saveRole')}
          </Button>

          {role && (
            <Button kind="danger" icon="close" onPress={() => setConfirmDelete(true)} disabled={busy}>
              {t('deleteAction')}
            </Button>
          )}
        </View>

        <ConfirmModal
          open={open && !!role && confirmDelete}
          title={t('deleteRoleTitle')}
          message={role ? t('deleteRoleConfirm', { name: role.name }) : ''}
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

      <FeaturePickerSheet
        open={open && subSheet === 'features'}
        selectedKeys={selectedKeys}
        onToggleFeature={toggleFeatureInRole}
        onAddFeature={() => setSubSheet('createFeature')}
        onClose={() => setSubSheet('none')}
      />

      <CreateFeatureSheet
        open={open && subSheet === 'createFeature'}
        onCreated={(created) => {
          setPermissions((prev) => ({ ...prev, [created.key]: fullFeaturePermission(created) }));
        }}
        onClose={() => setSubSheet('features')}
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
      featuresList: { gap: r.ms(10) },
      featureCard: {
        borderRadius: r.ms(14),
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        padding: r.ms(12),
        gap: r.ms(10),
      },
      featureHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(8),
      },
      featureTitle: {
        fontSize: r.fs(14),
        fontWeight: '700',
        color: theme.colors.text,
      },
      selectAllBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        paddingVertical: r.ms(2),
      },
      selectAllLabel: {
        fontSize: r.fs(12),
        fontWeight: '600',
        color: theme.colors.primary,
      },
      actionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(8),
      },
      checkOptionBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(7),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(7),
        borderRadius: r.ms(10),
        borderWidth: 1,
      },
      checkboxBase: {
        width: r.ms(20),
        height: r.ms(20),
        borderRadius: r.ms(6),
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.8 },
    });

    return {
      form: sheet.form,
      featuresList: sheet.featuresList,
      featureCard: sheet.featureCard,
      featureHeader: sheet.featureHeader,
      featureTitle: sheet.featureTitle,
      selectAllButton: ({ pressed }: PressableStateCallbackType) => [sheet.selectAllBase, pressed && sheet.pressed],
      selectAllLabel: sheet.selectAllLabel,
      actionsGrid: sheet.actionsGrid,
      checkOption: (checked: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.checkOptionBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      checkbox: (checked: boolean) => [
        sheet.checkboxBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.primary : theme.colors.surface,
        },
      ],
      checkLabel: (checked: boolean) => ({
        fontSize: r.fs(12.5),
        fontWeight: checked ? ('700' as const) : ('500' as const),
        color: checked ? theme.colors.primary : theme.colors.text,
      }),
    };
  }, [theme, r]);
}
