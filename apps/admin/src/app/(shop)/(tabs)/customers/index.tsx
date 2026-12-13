import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import type { Customer } from '../../../../api/types';
import { usePermissions } from '../../../../features/access/queries';
import { AddCustomerSheet } from '../../../../features/customers/AddCustomerSheet';
import { EditCustomerSheet } from '../../../../features/customers/EditCustomerSheet';
import { useCustomers } from '../../../../features/customers/queries';
import { customerFilters } from '../../../../features/customers/store';
import { formattingLocales } from '../../../../features/preferences/messages';
import { usePreferences } from '../../../../features/preferences/Provider';
import { ApiFeedback } from '../../../../ui/ApiState';
import { CompactTable, TableText, type TableColumn } from '../../../../ui/CompactTable';
import { Button } from '../../../../ui/Controls';
import { Icon } from '../../../../ui/Icon';
import { PermissionGate, ShopScreen } from '../../../../ui/Shop';
import { ShopPageBanner } from '../../../../ui/ShopHeader';
import { formatTableDate, tableDateOptions } from '../../../../ui/table-date';

const pageSize = 5;

export default function CustomersRoute() {
  return <PermissionGate featureKey="customers" action="read"><Customers /></PermissionGate>;
}

function Customers() {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t, language } = usePreferences();
  const { can } = usePermissions();
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(formattingLocales[language], tableDateOptions), [language]);
  const filter = useStore(customerFilters);
  const [searchText, setSearchText] = useState(filter.query);
  const [addOpen, setAddOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const addTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const canEdit = can('customers', 'edit');
  const canDelete = can('customers', 'delete');
  const canManage = canEdit || canDelete;
  useEffect(() => { setSearchText(filter.query); }, [filter.query]);
  const result = useCustomers({ page: filter.page, pageSize, q: filter.query });
  const page = result.data;
  const columns: TableColumn<Customer>[] = [
    { key: 'name', title: t('customer'), weight: 1.4, render: (record, compact) => (
      <Pressable
        accessibilityRole={canManage ? 'button' : undefined}
        disabled={!canManage}
        onPress={() => setEditingCustomer(record)}
        style={styles.customerButton}
      >
        <View style={styles.customerHeader}>
          <View style={styles.customerTitleGroup}>
            <TableText emphasis>{record.name}</TableText>
            <View style={styles.verifyBadge(Boolean(record.verified))}>
              <Text style={styles.verifyBadgeText(Boolean(record.verified))}>
                {t(record.verified ? 'verifiedCustomer' : 'unverifiedCustomer')}
              </Text>
            </View>
          </View>
          {canManage && <Icon name="chevronRight" size={theme.tokens.icon.xs} />}
        </View>
        {compact && <>
          {!!record.address && <TableText>{record.address}</TableText>}
          <TableText>{t('createdOn', { date: formatTableDate(record.createdAt, dateFormat) ?? '—' })}</TableText>
        </>}
      </Pressable>
    ) },
    { key: 'phone', title: t('phoneNumber'), weight: 1, render: record => <TableText selectable>{record.phone}</TableText> },
    { key: 'address', title: t('address'), weight: 1.65, hideOnCompact: true,
      render: record => <TableText>{record.address}</TableText> },
    { key: 'created', title: t('createdDate'), weight: 1.2, hideOnCompact: true,
      render: record => <TableText>{formatTableDate(record.createdAt, dateFormat) ?? '—'}</TableText> },
  ];

  function clear() {
    setSearchText('');
    filter.search('');
  }

  return <ShopScreen
    title={t('customers')}
    subtitle={t('directoryHelp')}
    hasInputs
    refreshing={result.isFetching && !!page}
    onRefresh={() => void result.refetch()}
    renderBanner={() => (
      <ShopPageBanner
        title={t('customers')}
        subtitle={t('directoryHelp')}
        photo="customers"
        bottomSlot={
          <View style={styles.searchPill}>
            <View aria-hidden style={styles.searchIcon}>
              <Icon name="search" tint={theme.colors.textMuted} size={16} />
            </View>
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t('searchCustomer')}
              placeholderTextColor={theme.colors.textMuted}
              accessibilityLabel={t('searchCustomer')}
              returnKeyType="search"
              maxLength={120}
              onSubmitEditing={() => filter.search(searchText)}
              style={styles.searchInput}
            />
            {!!(searchText || filter.query) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('clearSearch')}
                onPress={clear}
                style={styles.clearButton}
              >
                <Icon name="close" tint={theme.colors.textMuted} size={15} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('search')}
              onPress={() => filter.search(searchText)}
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
        {page ? t('totalRecords', { count: page.pagination.totalItems }) : t('customers')}
      </Text>
      {can('customers', 'create') && (
        <Button ref={addTrigger} icon="add" onPress={() => setAddOpen(true)}>{t('newCustomer')}</Button>
      )}
    </View>
    <ApiFeedback error={result.error} retry={() => void result.refetch()} />
    <CompactTable serialNumbers label={t('customers')} columns={columns} data={page} skeletonRows={pageSize}
      loading={result.isPending} busy={result.isFetching} onPage={filter.turnPage}
      emptyIcon="customers" emptyMessage={t(filter.query ? 'noResults' : 'noCustomers')} />
    <AddCustomerSheet open={addOpen} onClose={() => setAddOpen(false)} returnFocusRef={addTrigger} />
    <EditCustomerSheet
      customer={editingCustomer}
      canEdit={canEdit}
      canDelete={canDelete}
      onClose={() => setEditingCustomer(null)}
    />
  </ShopScreen>;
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
      searchIcon: {
        alignItems: 'center',
        justifyContent: 'center',
      },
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
        backgroundColor: theme.colors.primary,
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
      customerButtonBase: {
        justifyContent: 'center',
        minHeight: 44,
        gap: r.ms(3),
      },
      customerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(6),
      },
      customerTitleGroup: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: r.ms(6),
      },
      verifyBadgeBase: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: r.ms(999),
      },
      verifyBadgeOn: {
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.readySurface,
      },
      verifyBadgeOff: {
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
      },
      verifyTextOn: {
        fontSize: r.fs(10),
        fontWeight: '700',
        color: theme.isDark ? theme.colors.readySurface : '#2B5B3A',
      },
      verifyTextOff: {
        fontSize: r.fs(10),
        fontWeight: '700',
        color: theme.colors.textMuted,
      },
      pressed: { opacity: 0.8 },
    });
    return {
      customerButton: ({ pressed }: PressableStateCallbackType) => [sheet.customerButtonBase, pressed && sheet.pressed],
      customerHeader: sheet.customerHeader,
      customerTitleGroup: sheet.customerTitleGroup,
      verifyBadge: (verified: boolean) => [sheet.verifyBadgeBase, verified ? sheet.verifyBadgeOn : sheet.verifyBadgeOff],
      verifyBadgeText: (verified: boolean) => (verified ? sheet.verifyTextOn : sheet.verifyTextOff),
      searchPill: sheet.searchPill,
      searchIcon: sheet.searchIcon,
      searchInput: sheet.searchInput,
      clearButton: ({ pressed }: PressableStateCallbackType) => [sheet.clearButtonBase, pressed && sheet.pressed],
      searchButton: ({ pressed }: PressableStateCallbackType) => [sheet.searchButtonBase, pressed && sheet.pressed],
      toolbar: sheet.toolbar,
      summary: sheet.summary,
    };
  }, [theme, r]);
}
