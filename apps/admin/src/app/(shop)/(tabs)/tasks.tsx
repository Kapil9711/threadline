import { type ComponentRef, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import type { Order, OrderStatus } from '../../../api/types';
import { usePermissions } from '../../../features/access/queries';
import { useSession } from '../../../features/auth/use-session';
import { OrderDetailsSheet } from '../../../features/orders/OrderDetailsSheet';
import { OrderStatusSheet } from '../../../features/orders/OrderStatusSheet';
import { useAdvanceOrder, useInfiniteOrders } from '../../../features/orders/queries';
import { taskTabStore } from '../../../features/orders/store';
import { TaskOrderCard, TaskOrderSkeletons } from '../../../features/orders/TaskOrderCard';
import { mergeOrderPages } from '../../../features/orders/tasks';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback } from '../../../ui/ApiState';
import { Icon } from '../../../ui/Icon';
import { Panel, PermissionGate, ShopScreen, statusLabel } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';
import { tableDateOptions } from '../../../ui/table-date';

export default function TasksRoute() {
  return <PermissionGate featureKey="orders" action="read"><Tasks /></PermissionGate>;
}

function Tasks() {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const formats = useMemo(() => ({
    serialNumbers: new Intl.NumberFormat(locale, { useGrouping: false }),
    currency: new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR' }),
    dates: new Intl.DateTimeFormat(locale, tableDateOptions),
    dueDates: new Intl.DateTimeFormat(locale, { ...tableDateOptions, timeZone: 'UTC' }),
  }), [locale]);
  const { session } = useSession();
  const staff = session?.account.role === 'admin' || !!session?.account.rbacRoleId;
  const { can } = usePermissions();
  const canEditOrder = can('orders', 'edit');
  const tab = useStore(taskTabStore, (state) => state.tab);
  const setTab = useStore(taskTabStore, (state) => state.setTab);
  const [statusOrder, setStatusOrder] = useState<Order | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const statusTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const detailTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const statusBusy = useRef(false);
  const upcomingOrders = useInfiniteOrders({ pageSize: 12, q: '', bucket: 'upcoming' });
  const overdueOrders = useInfiniteOrders({ pageSize: 12, q: '', bucket: 'overdue' });
  const advance = useAdvanceOrder(statusOrder?.id ?? '');

  const upcomingItems = useMemo(() => mergeOrderPages(upcomingOrders.data?.pages), [upcomingOrders.data?.pages]);
  const overdueItems = useMemo(() => mergeOrderPages(overdueOrders.data?.pages), [overdueOrders.data?.pages]);
  const upcomingTotal = upcomingOrders.data?.pages[0]?.pagination.totalItems ?? upcomingItems.length;
  const overdueTotal = overdueOrders.data?.pages[0]?.pagination.totalItems ?? overdueItems.length;
  const activeQuery = tab === 'upcoming' ? upcomingOrders : overdueOrders;
  const visible = tab === 'upcoming' ? upcomingItems : overdueItems;

  async function selectOrderStatus(status: OrderStatus) {
    if (!statusOrder || status === statusOrder.status || statusBusy.current) return;
    statusBusy.current = true;
    try {
      await advance.mutateAsync(status);
      setStatusOrder(null);
      setStatusSuccess(status);
    } catch {
      // Displayed via OrderStatusSheet ApiFeedback
    } finally {
      statusBusy.current = false;
    }
  }

  return (
    <ShopScreen
      title={t('tasks')}
      subtitle={t('tasksHelp')}
      refreshing={activeQuery.isFetching && !activeQuery.isFetchingNextPage && !!activeQuery.data}
      onRefresh={() => {
        void upcomingOrders.refetch();
        void overdueOrders.refetch();
      }}
      onEndReached={() => {
        if (activeQuery.hasNextPage && !activeQuery.isFetchingNextPage) {
          void activeQuery.fetchNextPage();
        }
      }}
    >
      <View accessibilityRole="tablist" style={styles.tabBar}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'upcoming' }}
          onPress={() => setTab('upcoming')}
          style={styles.tabButton(tab === 'upcoming')}
        >
          <Icon name="calendar" tint={tab === 'upcoming' ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.primary} size={16} />
          <Text numberOfLines={1} style={styles.tabText(tab === 'upcoming')}>{t('todayAndUpcoming')}</Text>
          <View style={styles.countBadge(tab === 'upcoming', false)}>
            <Text style={styles.countText(tab === 'upcoming', false)}>{formats.serialNumbers.format(upcomingTotal)}</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'overdue' }}
          onPress={() => setTab('overdue')}
          style={styles.tabButton(tab === 'overdue')}
        >
          <Icon name="clock" tint={tab === 'overdue' ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.danger} size={16} />
          <Text numberOfLines={1} style={styles.tabText(tab === 'overdue')}>{t('overdueOrders')}</Text>
          <View style={styles.countBadge(tab === 'overdue', true)}>
            <Text style={styles.countText(tab === 'overdue', true)}>{formats.serialNumbers.format(overdueTotal)}</Text>
          </View>
        </Pressable>
      </View>

      <ApiFeedback error={activeQuery.error} retry={() => void activeQuery.refetch()} />
      {!activeQuery.data && activeQuery.isPending && <TaskOrderSkeletons staff={staff} />}

      {activeQuery.data && !activeQuery.error && visible.length === 0 && (
        <Panel style={styles.emptyPanel}>
          <View aria-hidden style={styles.emptyIconBadge}>
            <Icon name={tab === 'upcoming' ? 'calendar' : 'clock'} tint={theme.colors.primary} size={24} />
          </View>
          <Text style={styles.emptyText}>{t(tab === 'upcoming' ? 'noUpcomingTasks' : 'noOverdueTasks')}</Text>
        </Panel>
      )}

      {activeQuery.data && visible.length > 0 && (
        <View style={styles.list}>
          {visible.map(order => (
            <TaskOrderCard
              key={order.id}
              order={order}
              {...formats}
              onPress={(trigger) => {
                detailTrigger.current = trigger.current;
                setSelectedOrder(order);
              }}
              onChangeStatus={canEditOrder ? (trigger) => {
                statusTrigger.current = trigger.current;
                advance.reset();
                setStatusOrder(order);
              } : undefined}
            />
          ))}
          {activeQuery.isFetchingNextPage && (
            <View style={styles.loadMore}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
            </View>
          )}
        </View>
      )}

      <OrderDetailsSheet
        open={!!selectedOrder}
        order={selectedOrder ?? undefined}
        onClose={() => setSelectedOrder(null)}
        returnFocusRef={detailTrigger}
      />

      <OrderStatusSheet
        open={!!statusOrder}
        onClose={() => { if (!statusBusy.current) setStatusOrder(null); }}
        returnFocusRef={statusTrigger}
        currentStatus={statusOrder?.status}
        pending={advance.isPending}
        error={advance.error}
        onSelect={(status) => void selectOrderStatus(status)}
      />

      <SuccessModal
        open={!!statusSuccess}
        title={t('statusSaved')}
        message={statusSuccess ? t('statusUpdatedMessage', { status: t(statusLabel[statusSuccess]) }) : ''}
        actionLabel={t('done')}
        onConfirm={() => setStatusSuccess(null)}
      />
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      tabBar: {
        flexDirection: 'row',
        gap: r.ms(8),
        padding: r.ms(4),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        width: '100%',
        maxWidth: 860,
        alignSelf: 'center',
      },
      tabButtonBase: {
        flex: 1,
        minWidth: 0,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(6),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(12),
      },
      countBadgeBase: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: r.ms(999),
      },
      emptyPanel: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: r.ms(36),
        gap: r.ms(12),
        width: '100%',
        maxWidth: 860,
        alignSelf: 'center',
      },
      emptyIconBadge: {
        width: r.ms(54),
        height: r.ms(54),
        borderRadius: r.ms(18),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      },
      emptyText: {
        color: theme.colors.textMuted,
        fontSize: r.fs(14),
        textAlign: 'center',
      },
      list: {
        gap: r.tokens.spacing.md,
        width: '100%',
        maxWidth: 860,
        alignSelf: 'center',
      },
      pressed: { opacity: 0.82 },
      loadMore: {
        paddingVertical: r.tokens.spacing.md,
        alignItems: 'center',
      },
    });

    return {
      tabBar: sheet.tabBar,
      tabButton: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.tabButtonBase,
        { backgroundColor: selected ? theme.colors.primary : 'transparent' },
        pressed && sheet.pressed,
      ],
      tabText: (selected: boolean) => ({
        fontSize: r.fs(13),
        fontWeight: '600' as const,
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.text,
        flexShrink: 1,
      }),
      countBadge: (selected: boolean, danger: boolean) => [
        sheet.countBadgeBase,
        {
          backgroundColor: selected
            ? (theme.isDark ? 'rgba(33, 24, 32, 0.16)' : 'rgba(255, 255, 255, 0.2)')
            : danger ? theme.colors.dangerSurface : theme.colors.blush,
        },
      ],
      countText: (selected: boolean, danger: boolean) => ({
        fontSize: r.fs(11),
        fontWeight: '700' as const,
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : danger ? theme.colors.danger : theme.colors.primary,
        fontVariant: ['tabular-nums'] as ('tabular-nums')[],
      }),
      emptyPanel: sheet.emptyPanel,
      emptyIconBadge: sheet.emptyIconBadge,
      emptyText: sheet.emptyText,
      list: sheet.list,
      loadMore: sheet.loadMore,
    };
  }, [theme, r]);
}
