import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Page, PermissionAction, RbacRole } from '../../../api/types';
import { RoleFormSheet } from '../../../features/access/RoleFormSheet';
import { useFeatures, useRoles } from '../../../features/access/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback } from '../../../ui/ApiState';
import { CompactTable, TableText, type TableColumn } from '../../../ui/CompactTable';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { AdminOnly, ShopScreen } from '../../../ui/Shop';
import { formatTableDate, tableDateOptions } from '../../../ui/table-date';

const actionLabel = {
  read: 'permRead',
  create: 'permCreate',
  edit: 'permEdit',
  delete: 'permDelete',
} as const satisfies Record<PermissionAction, 'permRead' | 'permCreate' | 'permEdit' | 'permDelete'>;

export default function RolesRoute() {
  return (
    <AdminOnly>
      <RolesScreen />
    </AdminOnly>
  );
}

/**
 * Admin roles screen displaying all RBAC roles with detailed feature permissions in a table
 * and a bottom-sheet creator/editor.
 */
function RolesScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t, language } = usePreferences();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language]), [language]);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(formattingLocales[language], tableDateOptions), [language]);

  const roles = useRoles();
  const features = useFeatures();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RbacRole | null>(null);

  const featureNameByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of features.data ?? []) map.set(item.key, item.name);
    return map;
  }, [features.data]);

  const rolePage: Page<RbacRole> | undefined = useMemo(() => {
    if (!roles.data) return undefined;
    return {
      items: roles.data,
      pagination: {
        page: 1,
        pageSize: Math.max(roles.data.length, 6),
        totalItems: roles.data.length,
        totalPages: 1,
      },
    };
  }, [roles.data]);

  function formatPermissionSummary(role: RbacRole): string[] {
    return role.permissions
      .filter((p) => p.read || p.create || p.edit || p.delete)
      .map((p) => {
        const label = featureNameByKey.get(p.featureKey) ?? p.featureKey;
        const actions: string[] = [];
        if (p.read) actions.push(t(actionLabel.read));
        if (p.create) actions.push(t(actionLabel.create));
        if (p.edit) actions.push(t(actionLabel.edit));
        if (p.delete) actions.push(t(actionLabel.delete));
        return `${label}: ${actions.length === 4 ? t('selectAll') : actions.join(', ')}`;
      });
  }

  const columns: TableColumn<RbacRole>[] = [
    {
      key: 'name',
      title: t('roleName'),
      weight: 1.15,
      render: (role, compact) => {
        const summaryLines = compact ? formatPermissionSummary(role) : [];
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setEditingRole(role);
              setSheetOpen(true);
            }}
            style={styles.roleButton}
          >
            <View style={styles.roleHeader}>
              <TableText emphasis>{role.name}</TableText>
              <Icon name="chevronRight" size={theme.tokens.icon.xs} tint={theme.colors.textMuted} />
            </View>
            {compact && summaryLines.length > 0 && (
              <TableText>{summaryLines.join(' · ')}</TableText>
            )}
          </Pressable>
        );
      },
    },
    {
      key: 'permissions',
      title: t('permissionsLabel'),
      weight: 2.0,
      hideOnCompact: true,
      render: (role) => {
        const lines = formatPermissionSummary(role);
        if (lines.length === 0) return <TableText>—</TableText>;
        return (
          <View style={styles.permList}>
            {lines.map((line) => (
              <View key={line} style={styles.permBadge}>
                <Text numberOfLines={1} style={styles.permBadgeText}>{line}</Text>
              </View>
            ))}
          </View>
        );
      },
    },
    {
      key: 'updated',
      title: t('createdDate'),
      weight: 0.95,
      hideOnCompact: true,
      render: (role) => <TableText>{formatTableDate(role.updatedAt, dateFormat) ?? '—'}</TableText>,
    },
  ];

  return (
    <ShopScreen
      title={t('roles')}
      subtitle={t('rolesHelp')}
      compact
      allowWithoutClient
      refreshing={roles.isFetching && !!roles.data}
      onRefresh={() => void roles.refetch()}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
    >
      <View style={styles.toolbar}>
        <Text style={styles.summary}>
          {roles.data ? `${numberFormat.format(roles.data.length)} ${t('roles')}` : t('roles')}
        </Text>
        <Button
          icon="add"
          onPress={() => {
            setEditingRole(null);
            setSheetOpen(true);
          }}
        >
          {t('newRole')}
        </Button>
      </View>

      <ApiFeedback error={roles.error} retry={() => void roles.refetch()} />

      <CompactTable<RbacRole>
        label={t('roles')}
        columns={columns}
        data={rolePage}
        loading={roles.isPending && !roles.data}
        busy={roles.isFetching}
        skeletonRows={5}
        emptyIcon="settings"
        emptyMessage={t('noRoles')}
        onPage={() => undefined}
      />

      <RoleFormSheet
        open={sheetOpen}
        role={editingRole}
        onClose={() => {
          setSheetOpen(false);
          setEditingRole(null);
        }}
      />
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      toolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: r.ms(10),
      },
      summary: {
        color: theme.colors.textMuted,
        fontSize: r.fs(13),
        fontWeight: '600',
      },
      roleButtonBase: {
        justifyContent: 'center',
        minHeight: 44,
        gap: r.ms(3),
      },
      roleHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(6),
      },
      permList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(5),
      },
      permBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.blush,
      },
      permBadgeText: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      pressed: { opacity: 0.8 },
    });

    return {
      toolbar: sheet.toolbar,
      summary: sheet.summary,
      roleButton: ({ pressed }: PressableStateCallbackType) => [sheet.roleButtonBase, pressed && sheet.pressed],
      roleHeader: sheet.roleHeader,
      permList: sheet.permList,
      permBadge: sheet.permBadge,
      permBadgeText: sheet.permBadgeText,
    };
  }, [theme, r]);
}
