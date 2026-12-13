import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { PermissionAction, RbacRole, RolePermission } from '../../../api/types';
import { useCreateRole, useDeleteRole, useFeatures, useRoles, useUpdateRole } from '../../../features/access/queries';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Panel, ShopScreen } from '../../../ui/Shop';

const actionLabel = {
  read: 'permRead',
  create: 'permCreate',
  edit: 'permEdit',
  delete: 'permDelete',
} as const satisfies Record<PermissionAction, 'permRead' | 'permCreate' | 'permEdit' | 'permDelete'>;

export default function RolesRoute() {
  return <AdminOnly><RolesScreen /></AdminOnly>;
}

function RolesScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { t } = usePreferences();
  const roles = useRoles();
  const features = useFeatures();
  const create = useCreateRole();
  const update = useUpdateRole();
  const remove = useDeleteRole();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<Record<string, RolePermission>>({});
  const [submitted, setSubmitted] = useState(false);

  const busy = create.isPending || update.isPending || remove.isPending;

  function startCreate() {
    create.reset();
    update.reset();
    setEditingId(null);
    setName('');
    setPermissions({});
    setSubmitted(false);
  }

  function startEdit(role: RbacRole) {
    create.reset();
    update.reset();
    setEditingId(role.id);
    setName(role.name);
    const map: Record<string, RolePermission> = {};
    for (const item of role.permissions) map[item.featureKey] = { ...item };
    setPermissions(map);
    setSubmitted(false);
  }

  function togglePermission(featureKey: string, action: PermissionAction) {
    setPermissions((prev) => {
      const current = prev[featureKey] ?? { featureKey, read: false, create: false, edit: false, delete: false };
      return { ...prev, [featureKey]: { ...current, [action]: !current[action] } };
    });
  }

  async function save() {
    setSubmitted(true);
    if (!name.trim()) return;
    const list = Object.values(permissions).filter((item) => item.read || item.create || item.edit || item.delete);
    try {
      if (editingId) {
        await update.mutateAsync({ id: editingId, input: { name: name.trim(), permissions: list } });
      } else {
        await create.mutateAsync({ name: name.trim(), permissions: list });
      }
      startCreate();
    } catch {
      // Displayed via mutation error
    }
  }

  return <ShopScreen title={t('roles')} subtitle={t('rolesHelp')} compact hasInputs
    onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} backDisabled={busy}>
    <Panel>
      <Text style={styles.sectionTitle}>{t(editingId ? 'editRole' : 'newRole')}</Text>
      <Field label={t('roleName')} value={name} onChangeText={setName} maxLength={60}
        error={submitted && !name.trim() ? t('requiredField') : undefined} editable={!busy} />
      {features.isPending && !features.data && <LoadingRows count={2} />}
      {features.data?.map((feature) => {
        const perm = permissions[feature.key] ?? { featureKey: feature.key, read: false, create: false, edit: false, delete: false };
        return <View key={feature.id} style={styles.featureBlock}>
          <Text style={styles.featureTitle}>{feature.name}</Text>
          <View style={styles.chips}>
            {feature.actions.map((action) => (
              <Button key={action} kind="secondary" selected={perm[action]} disabled={busy}
                onPress={() => togglePermission(feature.key, action)}>
                {t(actionLabel[action])}
              </Button>
            ))}
          </View>
        </View>;
      })}
      <ApiFeedback error={create.error ?? update.error} />
      {(create.isSuccess || update.isSuccess) && !editingId && <EmptyState>{t('roleSaved')}</EmptyState>}
      <View style={styles.chips}>
        <Button onPress={() => void save()} disabled={busy}>{t(busy ? 'saving' : 'saveRole')}</Button>
        {editingId && <Button kind="quiet" disabled={busy} onPress={startCreate}>{t('cancel')}</Button>}
      </View>
    </Panel>

    <ApiFeedback error={roles.error ?? remove.error} retry={() => void roles.refetch()} />
    {roles.isPending && !roles.data && <LoadingRows count={2} />}
    {roles.data && !roles.data.length && <EmptyState>{t('noRoles')}</EmptyState>}
    {roles.data?.map((role) => (
      <Panel key={role.id}>
        <View style={styles.roleHeader}>
          <Text style={styles.sectionTitle}>{role.name}</Text>
          <View style={styles.chips}>
            <Button kind="secondary" disabled={busy} onPress={() => startEdit(role)}>{t('editRole')}</Button>
            <Button kind="quiet" disabled={busy} onPress={() => void remove.mutateAsync(role.id)}>{t('deleteAction')}</Button>
          </View>
        </View>
        {role.permissions.map((perm) => (
          <Text key={perm.featureKey} style={styles.meta}>
            {perm.featureKey}: {[perm.read && t('permRead'), perm.create && t('permCreate'), perm.edit && t('permEdit'), perm.delete && t('permDelete')].filter(Boolean).join(', ')}
          </Text>
        ))}
      </Panel>
    ))}
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      chips: { flexWrap: 'wrap' },
      roleHeader: { flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
    });
    return {
      sectionTitle: [theme.styles.Text, theme.styles.text.strong],
      featureTitle: [theme.styles.Text, theme.styles.text.strong],
      meta: [theme.styles.Text, theme.styles.text.muted],
      featureBlock: theme.styles.g1,
      chips: [theme.styles.row, theme.styles.g2, sheet.chips],
      roleHeader: [theme.styles.row, theme.styles.g2, sheet.roleHeader],
    };
  }, [theme]);
}
