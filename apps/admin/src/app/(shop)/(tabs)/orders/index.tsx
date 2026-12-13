import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import { orderStatuses, type Order, type OrderStatus } from '../../../../api/types';
import { usePermissions } from '../../../../features/access/queries';
import { useSession } from '../../../../features/auth/use-session';
import { CustomerPickerSheet } from '../../../../features/customers/CustomerPickerSheet';
import { CreateOrderSheet } from '../../../../features/orders/CreateOrderSheet';
import { formatDueDate } from '../../../../features/guest/preview';
import { OrderDetailsSheet } from '../../../../features/orders/OrderDetailsSheet';
import { OrderStatusSheet } from '../../../../features/orders/OrderStatusSheet';
import { useAdvanceOrder, useOrders } from '../../../../features/orders/queries';
import { orderFilters } from '../../../../features/orders/store';
import { formattingLocales } from '../../../../features/preferences/messages';
import { usePreferences } from '../../../../features/preferences/Provider';
import { ApiFeedback } from '../../../../ui/ApiState';
import { BottomSheet } from '../../../../ui/BottomSheet';
import { CompactTable, TableText, type TableColumn } from '../../../../ui/CompactTable';
import { Button } from '../../../../ui/Controls';
import { Icon, type IconName } from '../../../../ui/Icon';
import { OrderStatusBadge, ShopScreen, statusLabel } from '../../../../ui/Shop';
import { ShopPageBanner } from '../../../../ui/ShopHeader';
import { SuccessModal } from '../../../../ui/SuccessModal';
import { formatTableDate, tableDateOptions } from '../../../../ui/table-date';

const pageSize = 5;

const filterStatusIcon: Record<OrderStatus, IconName> = {
  received: 'orders',
  in_progress: 'clock',
  ready: 'check',
  collected: 'store',
  cancelled: 'close',
};

export default function Orders() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const { t, language } = usePreferences();
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(formattingLocales[language], tableDateOptions), [language]);
  const { can } = usePermissions();
  const admin = session?.account.role === 'admin' || !!session?.account.rbacRoleId;
  const filter = useStore(orderFilters);
  const [searchText, setSearchText] = useState(filter.query);
  useEffect(() => { setSearchText(filter.query); }, [filter.query]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [customerFilterOpen, setCustomerFilterOpen] = useState(false);
  const [statusOrder, setStatusOrder] = useState<Order | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const filterTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const customerFilterTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const canEditOrder = can('orders', 'edit');
  const canReadCustomers = admin && can('customers', 'read');
  const advance = useAdvanceOrder(statusOrder?.id ?? '');
  const result = useOrders({ page: filter.page, pageSize, q: filter.query, status: filter.status, customerId: filter.customerId });
  const page = result.data;
  const columns: TableColumn<Order>[] = [
    { key: 'order', title: t('orderNumberLabel'), weight: 1.5, render: (order, compact) => <OrderTableLink
      order={order} compact={compact} onPress={() => setSelectedOrder(order)} /> },
    ...(admin ? [{
      key: 'customer', title: t('customer'), weight: 1.3, hideOnCompact: true,
      render: (order: Order) => <TableText>{'customerName' in order ? order.customerName : ''}</TableText>,
    }] : []),
    { key: 'due', title: t('fulfillmentLabel'), weight: 1.05, hideOnCompact: true,
      render: order => <TableText>{formatDueDate(order.fulfillmentDate, formattingLocales[language])}</TableText> },
    { key: 'status', title: t('orderStatus'), weight: 1.05,
      render: order => canEditOrder ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('changeOrderStatus')}
          onPress={() => {
            advance.reset();
            setStatusOrder(order);
          }}
          style={styles.statusButton}
        >
          <OrderStatusBadge status={order.status} overdue={order.overdue} />
        </Pressable>
      ) : <OrderStatusBadge status={order.status} overdue={order.overdue} /> },
    { key: 'created', title: t('createdDate'), weight: 1.1, hideOnCompact: true,
      render: order => <TableText>{formatTableDate(order.createdAt, dateFormat) ?? '—'}</TableText> },
  ];

  async function selectOrderStatus(status: OrderStatus) {
    if (!statusOrder || status === statusOrder.status || advance.isPending) return;
    try {
      await advance.mutateAsync(status);
      setStatusOrder(null);
      setStatusSuccess(status);
    } catch {
      // Displayed via OrderStatusSheet ApiFeedback
    }
  }

  function clearSearch() {
    setSearchText('');
    filter.search('');
  }

  return <ShopScreen
    title={t(admin ? 'orders' : 'myOrders')}
    subtitle={t(admin ? 'ordersHelp' : 'myOrdersHelp')}
    hasInputs
    refreshing={result.isFetching && !!page}
    onRefresh={() => void result.refetch()}
    renderBanner={() => (
      <ShopPageBanner
        title={t(admin ? 'orders' : 'myOrders')}
        subtitle={t(admin ? 'ordersHelp' : 'myOrdersHelp')}
        photo="orders"
        bottomSlot={
          <View style={styles.searchPill}>
            <View aria-hidden style={styles.searchIcon}>
              <Icon name="search" tint={theme.colors.textMuted} size={16} />
            </View>
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t('searchOrders')}
              placeholderTextColor={theme.colors.textMuted}
              accessibilityLabel={t('searchOrders')}
              returnKeyType="search"
              maxLength={120}
              onSubmitEditing={() => filter.search(searchText)}
              style={styles.searchInput}
            />
            {!!(searchText || filter.query) && (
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
        {page ? t('totalRecords', { count: page.pagination.totalItems }) : t(admin ? 'orders' : 'myOrders')}
      </Text>
      {can('orders', 'create') && (
        <Button icon="add" onPress={() => setCreateOrderOpen(true)}>{t('newOrderAction')}</Button>
      )}
    </View>

    <View style={styles.filterRow}>
      <Pressable
        ref={filterTrigger}
        accessibilityRole="button"
        accessibilityLabel={t('orderStatus')}
        onPress={() => setFiltersOpen(true)}
        style={styles.filterChip(!!filter.status)}
      >
        <Icon name={filter.status ? filterStatusIcon[filter.status] : 'orders'} tint={theme.colors.primary} size={15} />
        <Text numberOfLines={1} style={styles.filterChipText(!!filter.status)}>
          {t(filter.status ? statusLabel[filter.status] : 'allStatuses')}
        </Text>
        <Icon name="chevronDown" tint={theme.colors.textMuted} size={14} />
      </Pressable>

      {canReadCustomers && (
        <Pressable
          ref={customerFilterTrigger}
          accessibilityRole="button"
          accessibilityLabel={t('customer')}
          onPress={() => setCustomerFilterOpen(true)}
          style={styles.filterChip(!!filter.customerId)}
        >
          <Icon name="customers" tint={theme.colors.primary} size={15} />
          <Text numberOfLines={1} style={styles.filterChipText(!!filter.customerId)}>
            {filter.customerName ?? t('customer')}
          </Text>
          <Icon name="chevronDown" tint={theme.colors.textMuted} size={14} />
        </Pressable>
      )}

      {!!(filter.query || filter.status || filter.customerId) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('clearFilters')}
          onPress={() => { setSearchText(''); filter.reset(); }}
          style={styles.clearFiltersChip}
        >
          <Icon name="close" tint={theme.colors.primary} size={16} />
        </Pressable>
      )}
    </View>

    <ApiFeedback error={result.error} retry={() => void result.refetch()} />
    <CompactTable serialNumbers label={t(admin ? 'orders' : 'myOrders')} columns={columns} data={page} skeletonRows={pageSize}
      loading={result.isPending} busy={result.isFetching} onPage={filter.turnPage}
      emptyIcon="orders" emptyMessage={t(filter.query || filter.status || filter.customerId ? 'noResults' : 'noOrders')} />

    <BottomSheet
      open={filtersOpen}
      title={t('orderStatus')}
      onClose={() => setFiltersOpen(false)}
      returnFocusRef={filterTrigger}
    >
      <View style={styles.sheetOptions}>
        {([undefined, ...orderStatuses] as const).map((status) => {
          const selected = status === filter.status;
          const iconName: IconName = status ? filterStatusIcon[status] : 'overview';
          return (
            <Pressable
              key={status ?? 'all'}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                filter.filter(status);
                setFiltersOpen(false);
              }}
              style={styles.filterOption(selected)}
            >
              <View style={styles.filterOptionLeft}>
                <View style={styles.filterIconBadge(status)}>
                  <Icon name={iconName} tint={styles.filterIconTint(status)} size={18} />
                </View>
                <Text style={styles.filterOptionTitle(selected)}>
                  {t(status ? statusLabel[status] : 'allStatuses')}
                </Text>
              </View>
              {selected ? (
                <View style={styles.filterCheckBadge}>
                  <Icon name="check" tint={theme.colors.white} size={14} />
                </View>
              ) : (
                <Icon name="chevronRight" tint={theme.colors.textMuted} size={16} />
              )}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
    <OrderDetailsSheet
      open={!!selectedOrder}
      order={selectedOrder ?? undefined}
      onClose={() => setSelectedOrder(null)}
    />
    <OrderStatusSheet
      open={!!statusOrder}
      onClose={() => { if (!advance.isPending) setStatusOrder(null); }}
      currentStatus={statusOrder?.status}
      pending={advance.isPending}
      error={advance.error}
      onSelect={(status) => void selectOrderStatus(status)}
    />
    {canReadCustomers && (
      <CustomerPickerSheet
        open={customerFilterOpen}
        selectedId={filter.customerId}
        onClose={() => setCustomerFilterOpen(false)}
        onSelect={(item) => filter.filterCustomer({ id: item.id, name: item.name })}
        returnFocusRef={customerFilterTrigger}
      />
    )}
    <SuccessModal
      open={!!statusSuccess}
      title={t('statusSaved')}
      message={statusSuccess ? t('statusUpdatedMessage', { status: t(statusLabel[statusSuccess]) }) : ''}
      actionLabel={t('done')}
      onConfirm={() => setStatusSuccess(null)}
    />
    <CreateOrderSheet
      open={createOrderOpen}
      onClose={() => setCreateOrderOpen(false)}
    />
  </ShopScreen>;
}

function OrderTableLink({ order, compact, onPress }: {
  order: Order; compact: boolean; onPress: () => void;
}) {
  const { t, language } = usePreferences();
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const styles = useOrderTableLinkStyles({ focused });
  const customer = 'customerName' in order ? order.customerName : undefined;
  const date = formatDueDate(order.fulfillmentDate, formattingLocales[language]);
  const label = t('viewOrderNumber', { number: order.orderNumber });
  const details = [customer, t('dueDate', { date })].filter(Boolean).join(' · ');
  return <Pressable accessibilityRole="link" accessibilityLabel={compact ? [label, details].join('. ') : label}
    onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={styles.pressable}>
    <View style={styles.orderHeading}>
      {!!order.thumbnailImage && (
        <Image source={{ uri: order.thumbnailImage }} style={styles.orderThumb} resizeMode="cover" />
      )}
      <View style={styles.orderNumber}><TableText emphasis>{order.orderNumber}</TableText></View>
      <Icon name="chevronRight" size={theme.tokens.icon.xs} />
    </View>
    {compact && <TableText>{details}</TableText>}
  </Pressable>;
}

function useOrderTableLinkStyles({ focused }: { focused: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      orderNumber: { flexShrink: 1 },
      orderThumb: {
        width: r.ms(30),
        height: r.ms(30),
        borderRadius: r.ms(8),
        backgroundColor: theme.colors.blush,
      },
    });
    return {
      ...sheet,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => [theme.styles.g1, {
        justifyContent: 'center', minHeight: 44, borderWidth: 1, borderRadius: theme.tokens.radius.sm,
        borderColor: focused ? theme.colors.primary : 'transparent', backgroundColor: pressed ? theme.colors.blush : 'transparent',
        }],
      orderHeading: [theme.styles.row, theme.styles.alignItems.center, theme.styles.g1],
    };
  }, [theme, r, focused]);
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const badgeBg: Record<OrderStatus | 'all', string> = {
      all: theme.colors.blush,
      received: theme.colors.blush,
      in_progress: theme.colors.progressSurface,
      ready: theme.colors.readySurface,
      collected: theme.colors.readySurface,
      cancelled: theme.colors.dangerSurface,
    };
    const badgeTint: Record<OrderStatus | 'all', string> = {
      all: theme.colors.primary,
      received: theme.colors.primary,
      in_progress: theme.isDark ? '#F0CB88' : '#6B4A14',
      ready: theme.isDark ? '#9FD6AE' : '#2B5B3A',
      collected: theme.isDark ? '#9FD6AE' : '#2B5B3A',
      cancelled: theme.colors.danger,
    };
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
      filterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
      },
      filterChipBase: {
        flex: 1,
        minWidth: 0,
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        paddingHorizontal: r.ms(11),
        paddingVertical: r.ms(7),
        borderRadius: r.ms(12),
        borderWidth: 1,
      },
      clearFiltersChipBase: {
        width: 40,
        height: 40,
        borderRadius: r.ms(12),
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      },
      statusButtonBase: {
        minHeight: 44,
        justifyContent: 'center',
        alignSelf: 'flex-start',
      },
      filterOptionBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(12),
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(11),
        borderRadius: r.ms(16),
        borderWidth: 1,
        minHeight: 56,
      },
      filterOptionLeft: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
      },
      filterIconBadgeBase: {
        width: r.ms(36),
        height: r.ms(36),
        borderRadius: r.ms(12),
        alignItems: 'center',
        justifyContent: 'center',
      },
      filterCheckBadge: {
        width: r.ms(26),
        height: r.ms(26),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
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
      filterRow: sheet.filterRow,
      filterChip: (active: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.filterChipBase,
        {
          borderColor: active ? theme.colors.primary : theme.colors.border,
          backgroundColor: active ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      filterChipText: (active: boolean) => ({
        flex: 1,
        fontSize: r.fs(13),
        fontWeight: active ? ('700' as const) : ('600' as const),
        color: active ? theme.colors.primary : theme.colors.text,
      }),
      clearFiltersChip: ({ pressed }: PressableStateCallbackType) => [sheet.clearFiltersChipBase, pressed && sheet.pressed],
      statusButton: ({ pressed }: PressableStateCallbackType) => [sheet.statusButtonBase, pressed && sheet.pressed],
      sheetOptions: theme.styles.g2,
      filterOption: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.filterOptionBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.blush : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      filterOptionLeft: sheet.filterOptionLeft,
      filterIconBadge: (status: OrderStatus | undefined) => [sheet.filterIconBadgeBase, { backgroundColor: badgeBg[status ?? 'all'] }],
      filterIconTint: (status: OrderStatus | undefined) => badgeTint[status ?? 'all'],
      filterOptionTitle: (selected: boolean) => ({
        fontSize: r.fs(15),
        fontWeight: selected ? ('700' as const) : ('600' as const),
        color: selected ? theme.colors.primary : theme.colors.text,
      }),
      filterCheckBadge: sheet.filterCheckBadge,
    };
  }, [theme, r]);
}
