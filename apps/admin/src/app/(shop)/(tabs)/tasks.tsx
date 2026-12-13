import { type ComponentRef, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import type { Order, OrderStatus } from '../../../api/types';
import { usePermissions } from '../../../features/access/queries';
import { useSession } from '../../../features/auth/use-session';
import { OrderStatusSheet } from '../../../features/orders/OrderStatusSheet';
import { useAdvanceOrder, useOrders } from '../../../features/orders/queries';
import { taskTabStore } from '../../../features/orders/store';
import { TaskOrderCard, TaskOrderSkeletons } from '../../../features/orders/TaskOrderCard';
import { partitionOrderTasks } from '../../../features/orders/tasks';
import { useOverview } from '../../../features/overview/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback } from '../../../ui/ApiState';
import { Icon } from '../../../ui/Icon';
import { Panel, PermissionGate, ShopScreen, statusLabel } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';
import { tableDateOptions } from '../../../ui/table-date';

type TaskTab = 'week' | 'overdue';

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
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const statusTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const statusBusy = useRef(false);
  const orders = useOrders({ page: 1, pageSize: 100, q: '' });
  const overview = useOverview();
  const advance = useAdvanceOrder(statusOrder?.id ?? '');

  const { dueThisWeek, overdue } = useMemo(
    () => partitionOrderTasks(orders.data?.items ?? [], overview.data?.weekStart, overview.data?.weekEnd),
    [orders.data?.items, overview.data?.weekStart, overview.data?.weekEnd],
  );
  const visible = tab === 'week' ? dueThisWeek : overdue;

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
      refreshing={orders.isFetching && !!orders.data}
      onRefresh={() => {
        void orders.refetch();
        void overview.refetch();
      }}
    >
      <View accessibilityRole="tablist" style={styles.tabBar}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'week' }}
          onPress={() => setTab('week')}
          style={styles.tabButton(tab === 'week')}
        >
          <Icon name="calendar" tint={tab === 'week' ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.primary} size={16} />
          <Text numberOfLines={1} style={styles.tabText(tab === 'week')}>{t('dueThisWeek')}</Text>
          <View style={styles.countBadge(tab === 'week', false)}>
            <Text style={styles.countText(tab === 'week', false)}>{formats.serialNumbers.format(dueThisWeek.length)}</Text>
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
            <Text style={styles.countText(tab === 'overdue', true)}>{formats.serialNumbers.format(overdue.length)}</Text>
          </View>
        </Pressable>
      </View>

      <ApiFeedback error={orders.error} retry={() => void orders.refetch()} />
      {!orders.data && orders.isPending && <TaskOrderSkeletons staff={staff} />}

      {orders.data && !orders.error && visible.length === 0 && (
        <Panel style={styles.emptyPanel}>
          <View aria-hidden style={styles.emptyIconBadge}>
            <Icon name={tab === 'week' ? 'calendar' : 'clock'} tint={theme.colors.primary} size={24} />
          </View>
          <Text style={styles.emptyText}>{t(tab === 'week' ? 'noTasksThisWeek' : 'noOverdueTasks')}</Text>
        </Panel>
      )}

      {orders.data && visible.length > 0 && (
        <View style={styles.list}>
          {visible.map(order => (
            <TaskOrderCard
              key={order.id}
              order={order}
              {...formats}
              onChangeStatus={canEditOrder ? (trigger) => {
                statusTrigger.current = trigger.current;
                advance.reset();
                setStatusOrder(order);
              } : undefined}
            />
          ))}
        </View>
      )}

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
    };
  }, [theme, r]);
}
