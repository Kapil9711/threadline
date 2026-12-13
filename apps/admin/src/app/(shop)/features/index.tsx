import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature, Page, PermissionAction } from '../../../api/types';
import { CreateFeatureSheet } from '../../../features/access/CreateFeatureSheet';
import { useDeleteFeature, useFeatures } from '../../../features/access/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback } from '../../../ui/ApiState';
import { CompactTable, TableText, type TableColumn } from '../../../ui/CompactTable';
import { ConfirmModal } from '../../../ui/ConfirmModal';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { AdminOnly, ShopScreen } from '../../../ui/Shop';

const actionLabel = {
  read: 'permRead',
  create: 'permCreate',
  edit: 'permEdit',
  delete: 'permDelete',
} as const satisfies Record<PermissionAction, 'permRead' | 'permCreate' | 'permEdit' | 'permDelete'>;

export default function FeaturesRoute() {
  return (
    <AdminOnly>
      <FeaturesScreen />
    </AdminOnly>
  );
}

/**
 * Admin features screen displaying all features in a table with a bottom-sheet creator and delete confirmation.
 */
function FeaturesScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t, language } = usePreferences();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language]), [language]);

  const features = useFeatures();
  const remove = useDeleteFeature();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingFeature, setEditingFeature] = useState<Feature | null>(null);
  const [deletingFeature, setDeletingFeature] = useState<Feature | null>(null);

  const featurePage: Page<Feature> | undefined = useMemo(() => {
    if (!features.data) return undefined;
    return {
      items: features.data,
      pagination: {
        page: 1,
        pageSize: Math.max(features.data.length, 6),
        totalItems: features.data.length,
        totalPages: 1,
      },
    };
  }, [features.data]);

  async function confirmRemove() {
    if (!deletingFeature || remove.isPending) return;
    try {
      await remove.mutateAsync(deletingFeature.id);
      setDeletingFeature(null);
    } catch {
      setDeletingFeature(null);
    }
  }

  const columns: TableColumn<Feature>[] = [
    {
      key: 'name',
      title: t('featureName'),
      weight: 1.45,
      render: (feature, compact) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => setEditingFeature(feature)}
          style={styles.nameCell}
        >
          <View style={styles.nameHeader}>
            <TableText emphasis>{feature.name}</TableText>
            <View style={[styles.statusBadge, !feature.active && styles.inactiveBadge]}>
              <Text style={styles.statusBadgeText}>
                {t(feature.active ? 'featureActive' : 'featureInactive')}
              </Text>
            </View>
            {feature.showInBottomTab && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{t('bottomTabBadge', { order: feature.tabOrder })}</Text>
              </View>
            )}
          </View>
          {compact && <TableText>{feature.key}</TableText>}
        </Pressable>
      ),
    },
    {
      key: 'key',
      title: t('featureKey'),
      weight: 1.0,
      hideOnCompact: true,
      render: (feature) => <TableText>{feature.key}</TableText>,
    },
    {
      key: 'actions',
      title: t('permissionsLabel'),
      weight: 1.45,
      render: (feature) => (
        <TableText>
          {feature.actions.map((action) => t(actionLabel[action])).join(', ')}
        </TableText>
      ),
    },
    {
      key: 'type',
      title: t('deleteAction'),
      weight: 0.9,
      render: (feature) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('deleteAction')}
          disabled={remove.isPending}
          onPress={() => {
            remove.reset();
            setDeletingFeature(feature);
          }}
          style={styles.deleteButton}
        >
          <Icon name="close" size={14} tint={theme.colors.danger} />
          <Text style={styles.deleteText}>{t('deleteAction')}</Text>
        </Pressable>
      ),
    },
  ];

  return (
    <ShopScreen
      title={t('features')}
      subtitle={t('featuresHelp')}
      allowWithoutClient
      refreshing={features.isFetching && !!features.data}
      onRefresh={() => void features.refetch()}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
      backDisabled={remove.isPending}
    >
      <View style={styles.toolbar}>
        <Text style={styles.summary}>
          {features.data ? `${numberFormat.format(features.data.length)} ${t('features')}` : t('features')}
        </Text>
        <Button icon="add" onPress={() => setSheetOpen(true)}>
          {t('newFeature')}
        </Button>
      </View>

      <ApiFeedback error={features.error ?? remove.error} retry={() => void features.refetch()} />

      <CompactTable<Feature>
        label={t('features')}
        columns={columns}
        data={featurePage}
        loading={features.isPending && !features.data}
        busy={features.isFetching}
        skeletonRows={5}
        emptyIcon="overview"
        emptyMessage={t('featuresHelp')}
        onPage={() => undefined}
      />

      <CreateFeatureSheet
        open={sheetOpen || !!editingFeature}
        feature={editingFeature}
        onClose={() => {
          setSheetOpen(false);
          setEditingFeature(null);
        }}
      />

      <ConfirmModal
        open={!!deletingFeature}
        title={t('deleteAction')}
        message={deletingFeature ? `${deletingFeature.name} (${deletingFeature.key})` : ''}
        confirmLabel={t('deleteAction')}
        busy={remove.isPending}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setDeletingFeature(null)}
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
      nameCell: { gap: r.ms(4) },
      nameHeader: { flexDirection: 'row', alignItems: 'center', gap: r.ms(6), flexWrap: 'wrap' },
      statusBadge: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: 999,
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
      },
      inactiveBadge: {
        backgroundColor: theme.colors.dangerSurface,
      },
      statusBadgeText: { fontSize: r.fs(10), fontWeight: '700', color: theme.colors.text },
      tabBadge: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: 999,
        backgroundColor: theme.colors.readySurface,
      },
      tabBadgeText: { fontSize: r.fs(10), fontWeight: '700', color: theme.colors.text },
      deleteBase: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(4),
        borderRadius: r.ms(8),
        backgroundColor: theme.colors.dangerSurface,
      },
      deleteText: {
        fontSize: r.fs(11.5),
        fontWeight: '700',
        color: theme.colors.danger,
      },
      pressed: { opacity: 0.78 },
    });

    return {
      toolbar: sheet.toolbar,
      summary: sheet.summary,
      nameCell: sheet.nameCell,
      nameHeader: sheet.nameHeader,
      statusBadge: sheet.statusBadge,
      inactiveBadge: sheet.inactiveBadge,
      statusBadgeText: sheet.statusBadgeText,
      tabBadge: sheet.tabBadge,
      tabBadgeText: sheet.tabBadgeText,
      deleteButton: ({ pressed }: PressableStateCallbackType) => [sheet.deleteBase, pressed && sheet.pressed],
      deleteText: sheet.deleteText,
    };
  }, [theme, r]);
}
