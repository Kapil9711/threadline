import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { usePermissions } from '../../../features/access/queries';
import { AddCustomerSheet } from '../../../features/customers/AddCustomerSheet';
import { customerFilters } from '../../../features/customers/store';
import { CreateOrderSheet } from '../../../features/orders/CreateOrderSheet';
import { OrderDetailsSheet } from '../../../features/orders/OrderDetailsSheet';
import { orderFilters } from '../../../features/orders/store';
import { formatOverviewDate, groupDueDates } from '../../../features/overview/chart';
import { resolveSearchAction, type SearchMode } from '../../../features/overview/overview-model';
import { AdminAccessSection, OverviewBento, OverviewHero } from '../../../features/overview/OverviewBento';
import { useOverview } from '../../../features/overview/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { OrderRow, OrderTableHeader, Panel, PermissionGate, ShopScreen } from '../../../ui/Shop';
import { displayFont } from '../../../ui/theme';

const skeletonSlots = ['openOrders', 'dueThisWeek', 'overdueOrders'] as const;

export default function DashboardRoute() {
  return <PermissionGate featureKey="overview" action="read"><Dashboard /></PermissionGate>;
}

function Dashboard() {
  const styles = useStyles();
  const router = useRouter();
  const { t, language } = usePreferences();
  const r = useResponsive();
  const { isAdmin, activeClient, can } = usePermissions();
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [addOrderOpen, setAddOrderOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<import('../../../api/types').Order | null>(null);
  const query = useOverview();
  const data = query.data;
  const locale = formattingLocales[language];
  const format = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const subtitle = data ? formatOverviewDate(data.today, locale) : t('shopAtGlance');
  const schedule = data ? groupDueDates(data.upcomingOrders) : [];
  const canCustomers = can('customers', 'read');
  const canOrders = can('orders', 'read');
  const canCreateOrder = can('orders', 'create');
  const canCreateCustomer = can('customers', 'create');
  const needsClientSelection = isAdmin && !activeClient;

  function handleQuickSearch(mode: SearchMode, rawQuery: string) {
    const action = resolveSearchAction(mode, rawQuery, canCustomers, canOrders);
    if (!action) return;
    if (action.mode === 'customer') {
      customerFilters.getState().search(action.query);
    } else {
      orderFilters.getState().search(action.query);
    }
    router.navigate(action.target);
  }

  return (
    <ShopScreen
      title={r.isCompact ? t('shopAtGlance') : t('overviewTab')}
      subtitle={r.isCompact ? subtitle?.toLocaleUpperCase(locale) : subtitle}
      hasInputs
      allowWithoutClient
      refreshing={query.isFetching && !!data}
      onRefresh={() => { if (!needsClientSelection) void query.refetch(); }}
      renderBanner={() => (
        <OverviewHero
          title={r.isCompact ? t('shopAtGlance') : t('overviewTab')}
          subtitle={r.isCompact ? subtitle?.toLocaleUpperCase(locale) : subtitle}
          canCustomers={canCustomers}
          canOrders={canOrders}
          onSearch={handleQuickSearch}
        />
      )}
    >
      {Platform.OS === 'web' && !needsClientSelection && (
        <View style={styles.webBar}>
          <Button kind="quiet" disabled={query.isFetching} onPress={() => { void query.refetch(); }}>
            {t(query.isFetching ? 'refreshing' : 'refresh')}
          </Button>
        </View>
      )}
      {needsClientSelection ? (
        <>
          <AdminAccessSection isAdmin={isAdmin} onNavigate={(route) => router.push(route)} />
          <Panel>
            <Text style={styles.clientPrompt}>{t('selectClientToContinue')}</Text>
          </Panel>
        </>
      ) : (
        <>
          <ApiFeedback error={query.error} retry={query.isFetching ? undefined : () => void query.refetch()} />
          {!data && query.isPending && (
            <>
              <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={styles.metrics}>
                {skeletonSlots.map((slot) => <View key={slot} aria-hidden style={styles.metricSkeleton} />)}
              </View>
              <LoadingRows count={3} />
            </>
          )}
        </>
      )}
      {!needsClientSelection && data && (
        <>
          <OverviewBento
            data={data}
            format={format}
            isAdmin={isAdmin}
            canCreateOrder={canCreateOrder}
            canCreateCustomer={canCreateCustomer}
            canReadCustomers={canCustomers}
            canReadOrders={canOrders}
            onNavigate={(route) => router.push(route)}
            onAddCustomer={() => setAddCustomerOpen(true)}
            onAddOrder={() => setAddOrderOpen(true)}
          />
          <View style={styles.ordersSection}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.section}>{t('upcomingOrders')}</Text>
              {canOrders && (
                <Button kind="quiet" onPress={() => router.navigate('/orders')}>
                  {t('orders')}
                </Button>
              )}
            </View>
            {data.upcomingOrders.length === 0 ? (
              <EmptyState>{t('noUpcoming')}</EmptyState>
            ) : (
              <Panel style={styles.orderList}>
                {!r.isCompact && <OrderTableHeader />}
                {data.upcomingOrders.slice(0, r.isCompact ? 3 : 4).map((order, index) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    table={!r.isCompact}
                    striped={index % 2 === 1}
                    open={() => setSelectedOrder(order)}
                  />
                ))}
              </Panel>
            )}
          </View>
          {r.isCompact && schedule.length > 0 && (
            <Panel>
              <Text accessibilityRole="header" style={styles.scheduleTitle}>{t('orderDateChart')}</Text>
              <View style={styles.scheduleRow}>
                {schedule.slice(0, 3).map(({ date, count }) => (
                  <View key={date} style={styles.scheduleItem}>
                    <View aria-hidden style={styles.scheduleMarker(count)} />
                    <Text style={styles.scheduleLabel}>
                      {dates.format(new Date(date + 'T00:00:00Z'))} · {format.format(count)}
                    </Text>
                  </View>
                ))}
              </View>
            </Panel>
          )}
        </>
      )}
      <AddCustomerSheet open={addCustomerOpen} onClose={() => setAddCustomerOpen(false)} />
      <CreateOrderSheet
        open={addOrderOpen}
        onClose={() => setAddOrderOpen(false)}
        onCreated={() => router.navigate('/orders')}
      />
      <OrderDetailsSheet
        open={!!selectedOrder}
        order={selectedOrder ?? undefined}
        onClose={() => setSelectedOrder(null)}
      />
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      webBar: { alignSelf: 'flex-end' },
      metricsWrap: { flexWrap: 'wrap' },
      section: { fontFamily: displayFont, fontWeight: '700', fontSize: r.fs(20), color: theme.colors.primary },
      scheduleRow: { flexWrap: 'wrap' },
      metricSkeleton: { flex: 1, height: r.mvs(104), borderRadius: r.ms(16), backgroundColor: theme.colors.blush },
      ordersSection: { minWidth: 0 },
      sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.tokens.spacing.sm,
      },
      orderList: { gap: 0 },
      scheduleLabel: { color: theme.colors.textMuted, fontSize: r.fs(11) },
      clientPrompt: { color: theme.colors.textMuted, fontSize: r.fs(14), lineHeight: r.ms(20) },
    });
    return {
      webBar: sheet.webBar,
      clientPrompt: sheet.clientPrompt,
      metrics: [theme.styles.row, theme.styles.g2, sheet.metricsWrap],
      metricSkeleton: sheet.metricSkeleton,
      ordersSection: [theme.styles.g2, sheet.ordersSection],
      sectionHeader: sheet.sectionHeader,
      section: sheet.section,
      orderList: sheet.orderList,
      scheduleRow: [theme.styles.row, theme.styles.g2, sheet.scheduleRow],
      scheduleTitle: [theme.styles.Text, theme.styles.text.primary],
      scheduleItem: [theme.styles.row, theme.styles.alignItems.center, theme.styles.g1],
      scheduleMarker: (count: number) => ({
        height: r.ms(5),
        width: r.ms(6 + Math.min(count, 5) * 4),
        borderRadius: r.ms(3),
        backgroundColor: theme.colors.primary,
      }),
      scheduleLabel: sheet.scheduleLabel,
    };
  }, [theme, r]);
}
