import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Client } from '../../../api/types';
import { AddClientSheet } from '../../../features/access/AddClientSheet';
import { EditClientSheet } from '../../../features/access/EditClientSheet';
import { useClients } from '../../../features/access/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback } from '../../../ui/ApiState';
import { CompactTable, TableText, type TableColumn } from '../../../ui/CompactTable';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { AdminOnly, ShopScreen } from '../../../ui/Shop';
import { ShopPageBanner } from '../../../ui/ShopHeader';

const pageSize = 6;

export default function ClientsRoute() {
  return (
    <AdminOnly>
      <ClientsScreen />
    </AdminOnly>
  );
}

/**
 * Admin client directory using CompactTable with search, pagination, and edit/delete sheet.
 */
function ClientsScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t, language } = usePreferences();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language]), [language]);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ page: 1, q: '' });
  const [addOpen, setAddOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const clients = useClients({ ...filters, pageSize });
  const page = clients.data;

  const columns: TableColumn<Client>[] = [
    {
      key: 'name',
      title: t('clientNameLabel'),
      weight: 1.5,
      render: (record, compact) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => setEditingClient(record)}
          style={styles.clientButton}
        >
          <View style={styles.clientHeader}>
            <TableText emphasis>{record.labelName || record.name}</TableText>
            <Icon name="chevronRight" size={theme.tokens.icon.xs} tint={theme.colors.textMuted} />
          </View>
          {compact && (
            <>
              <TableText>{record.name}</TableText>
              <TableText>{record.email}</TableText>
            </>
          )}
        </Pressable>
      ),
    },
    {
      key: 'mobile',
      title: t('phoneNumber'),
      weight: 1.05,
      render: (record) => <TableText selectable>{record.mobileNumber}</TableText>,
    },
    {
      key: 'email',
      title: t('email'),
      weight: 1.4,
      hideOnCompact: true,
      render: (record) => <TableText selectable>{record.email}</TableText>,
    },
    {
      key: 'role',
      title: t('roleLabel'),
      weight: 0.9,
      render: (record) => (
        <View style={styles.roleBadge}>
          <Text numberOfLines={1} style={styles.roleBadgeText}>{record.roleName}</Text>
        </View>
      ),
    },
  ];

  function clearSearch() {
    setSearch('');
    setFilters({ page: 1, q: '' });
  }

  return (
    <ShopScreen
      title={t('clients')}
      subtitle={t('clientsHelp')}
      hasInputs
      allowWithoutClient
      refreshing={clients.isFetching && !!page}
      onRefresh={() => void clients.refetch()}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
      renderBanner={() => (
        <ShopPageBanner
          title={t('clients')}
          subtitle={t('clientsHelp')}
          photo="studio"
          bottomSlot={
            <View style={styles.searchPill}>
              <View aria-hidden style={styles.searchIcon}>
                <Icon name="search" tint={theme.colors.textMuted} size={16} />
              </View>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('searchClients')}
                placeholderTextColor={theme.colors.textMuted}
                accessibilityLabel={t('searchClients')}
                returnKeyType="search"
                maxLength={120}
                onSubmitEditing={() => setFilters({ page: 1, q: search.trim() })}
                style={styles.searchInput}
              />
              {!!search && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('clearSearch')}
                  onPress={clearSearch}
                  style={styles.clearButton}
                >
                  <Icon name="close" tint={theme.colors.textMuted} size={15} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('search')}
                onPress={() => setFilters({ page: 1, q: search.trim() })}
                style={styles.searchButton}
              >
                <Icon name="search" tint={theme.colors.white} size={15} />
              </Pressable>
            </View>
          }
        />
      )}
    >
      <View style={styles.toolbar}>
        <Text style={styles.summary}>
          {page ? numberFormat.format(page.pagination.totalItems) + ' ' + t('clients') : t('clients')}
        </Text>
        <Button icon="add" onPress={() => setAddOpen(true)}>
          {t('newClient')}
        </Button>
      </View>

      <ApiFeedback error={clients.error} retry={() => void clients.refetch()} />

      <CompactTable<Client>
        label={t('clients')}
        columns={columns}
        data={page}
        loading={clients.isPending && !page}
        busy={clients.isFetching}
        skeletonRows={pageSize}
        emptyIcon="store"
        emptyMessage={t(filters.q ? 'noResults' : 'noClients')}
        onPage={(nextPage) => setFilters({ ...filters, page: nextPage })}
      />

      <AddClientSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
      />

      <EditClientSheet
        client={editingClient}
        onClose={() => setEditingClient(null)}
      />
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      searchPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        paddingVertical: r.ms(4),
        paddingLeft: r.ms(12),
        paddingRight: r.ms(5),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: '#2D202C',
        shadowOpacity: theme.isDark ? 0.28 : 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      },
      searchIcon: { alignItems: 'center', justifyContent: 'center' },
      searchInput: {
        flex: 1,
        minWidth: 0,
        minHeight: 36,
        color: theme.colors.text,
        fontSize: r.fs(13),
        paddingVertical: r.ms(4),
      },
      clearButtonBase: {
        width: 34,
        height: 34,
        borderRadius: r.ms(999),
        alignItems: 'center',
        justifyContent: 'center',
      },
      searchButtonBase: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.brandBackdrop,
        alignItems: 'center',
        justifyContent: 'center',
      },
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
      clientButtonBase: {
        justifyContent: 'center',
        minHeight: 44,
        gap: r.ms(3),
      },
      clientHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(6),
      },
      roleBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.blush,
      },
      roleBadgeText: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      pressed: { opacity: 0.8 },
    });

    return {
      searchPill: sheet.searchPill,
      searchIcon: sheet.searchIcon,
      searchInput: sheet.searchInput,
      clearButton: ({ pressed }: PressableStateCallbackType) => [sheet.clearButtonBase, pressed && sheet.pressed],
      searchButton: ({ pressed }: PressableStateCallbackType) => [sheet.searchButtonBase, pressed && sheet.pressed],
      toolbar: sheet.toolbar,
      summary: sheet.summary,
      clientButton: ({ pressed }: PressableStateCallbackType) => [sheet.clientButtonBase, pressed && sheet.pressed],
      clientHeader: sheet.clientHeader,
      roleBadge: sheet.roleBadge,
      roleBadgeText: sheet.roleBadgeText,
    };
  }, [theme, r]);
}
