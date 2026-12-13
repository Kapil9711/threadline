import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Order, OrderStatus } from '../../../api/types';
import { usePermissions } from '../../../features/access/queries';
import { formatDueDate } from '../../../features/guest/preview';
import { OrderStatusSheet } from '../../../features/orders/OrderStatusSheet';
import { useAdvanceOrder, useOrders } from '../../../features/orders/queries';
import { partitionOrderTasks } from '../../../features/orders/tasks';
import { useOverview } from '../../../features/overview/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, LoadingRows } from '../../../ui/ApiState';
import { Icon } from '../../../ui/Icon';
import { OrderStatusBadge, Panel, PermissionGate, ShopScreen, statusLabel } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';

type TaskTab = 'week' | 'overdue';

export default function TasksRoute() {
  return <PermissionGate featureKey="orders" action="read"><Tasks /></PermissionGate>;
}

function Tasks() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const { can } = usePermissions();
  const canEditOrder = can('orders', 'edit');
  const [tab, setTab] = useState<TaskTab>('week');
  const [statusOrder, setStatusOrder] = useState<Order | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const orders = useOrders({ page: 1, pageSize: 100, q: '' });
  const overview = useOverview();
  const advance = useAdvanceOrder(statusOrder?.id ?? '');

  const { dueThisWeek, overdue } = useMemo(
    () => partitionOrderTasks(orders.data?.items ?? [], overview.data?.weekStart, overview.data?.weekEnd),
    [orders.data?.items, overview.data?.weekStart, overview.data?.weekEnd],
  );
  const visible = tab === 'week' ? dueThisWeek : overdue;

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
          <Icon name="calendar" tint={tab === 'week' ? theme.colors.white : theme.colors.primary} size={16} />
          <Text numberOfLines={1} style={styles.tabText(tab === 'week')}>{t('dueThisWeek')}</Text>
          <View style={styles.countBadge(tab === 'week', false)}>
            <Text style={styles.countText(tab === 'week', false)}>{numberFormat.format(dueThisWeek.length)}</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'overdue' }}
          onPress={() => setTab('overdue')}
          style={styles.tabButton(tab === 'overdue')}
        >
          <Icon name="clock" tint={tab === 'overdue' ? theme.colors.white : theme.colors.danger} size={16} />
          <Text numberOfLines={1} style={styles.tabText(tab === 'overdue')}>{t('overdueOrders')}</Text>
          <View style={styles.countBadge(tab === 'overdue', true)}>
            <Text style={styles.countText(tab === 'overdue', true)}>{numberFormat.format(overdue.length)}</Text>
          </View>
        </Pressable>
      </View>

      <ApiFeedback error={orders.error} retry={() => void orders.refetch()} />
      {!orders.data && orders.isPending && <LoadingRows count={4} />}

      {orders.data && visible.length === 0 && (
        <Panel style={styles.emptyPanel}>
          <View aria-hidden style={styles.emptyIconBadge}>
            <Icon name={tab === 'week' ? 'calendar' : 'clock'} tint={theme.colors.primary} size={24} />
          </View>
          <Text style={styles.emptyText}>{t(tab === 'week' ? 'noTasksThisWeek' : 'noOverdueTasks')}</Text>
        </Panel>
      )}

      {orders.data && visible.length > 0 && (
        <View style={styles.list}>
          {visible.map((order) => {
            const customer = 'customerName' in order ? order.customerName : undefined;
            const due = formatDueDate(order.fulfillmentDate, locale);
            return (
              <Pressable
                key={order.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })}
                style={styles.card}
              >
                <View style={styles.cardLeft}>
                  <View style={styles.cardTitleRow}>
                    {typeof order.srno === 'number' && (
                      <View style={styles.srnoBadge}>
                        <Text style={styles.srnoText}>#{numberFormat.format(order.srno)}</Text>
                      </View>
                    )}
                    <Text numberOfLines={1} style={styles.orderNumber}>{order.orderNumber}</Text>
                  </View>
                  <Text numberOfLines={1} style={styles.meta}>
                    {[customer, t('dueDate', { date: due })].filter(Boolean).join(' · ')}
                  </Text>
                </View>

                {canEditOrder ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('changeOrderStatus')}
                    onPress={() => {
                      advance.reset();
                      setStatusOrder(order);
                    }}
                    style={styles.statusTouch}
                  >
                    <OrderStatusBadge status={order.status} overdue={order.overdue} />
                  </Pressable>
                ) : (
                  <OrderStatusBadge status={order.status} overdue={order.overdue} />
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      <OrderStatusSheet
        open={!!statusOrder}
        onClose={() => { if (!advance.isPending) setStatusOrder(null); }}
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
      list: { gap: r.ms(10) },
      cardBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(12),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      cardLeft: {
        flex: 1,
        minWidth: 0,
        alignItems: 'flex-start',
        gap: r.ms(4),
      },
      cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
      },
      srnoBadge: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
      },
      srnoText: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.colors.primary,
        fontVariant: ['tabular-nums'],
      },
      orderNumber: {
        fontSize: r.fs(15),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      meta: {
        fontSize: r.fs(12),
        color: theme.colors.textMuted,
      },
      statusTouchBase: {
        minHeight: 40,
        justifyContent: 'center',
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
        color: selected ? theme.colors.white : theme.colors.text,
        flexShrink: 1,
      }),
      countBadge: (selected: boolean, danger: boolean) => [
        sheet.countBadgeBase,
        {
          backgroundColor: selected
            ? 'rgba(255, 255, 255, 0.2)'
            : danger ? theme.colors.dangerSurface : theme.colors.blush,
        },
      ],
      countText: (selected: boolean, danger: boolean) => ({
        fontSize: r.fs(11),
        fontWeight: '700' as const,
        color: selected ? theme.colors.white : danger ? theme.colors.danger : theme.colors.primary,
        fontVariant: ['tabular-nums'] as ('tabular-nums')[],
      }),
      emptyPanel: sheet.emptyPanel,
      emptyIconBadge: sheet.emptyIconBadge,
      emptyText: sheet.emptyText,
      list: sheet.list,
      card: ({ pressed }: PressableStateCallbackType) => [sheet.cardBase, pressed && sheet.pressed],
      cardLeft: sheet.cardLeft,
      cardTitleRow: sheet.cardTitleRow,
      srnoBadge: sheet.srnoBadge,
      srnoText: sheet.srnoText,
      orderNumber: sheet.orderNumber,
      meta: sheet.meta,
      statusTouch: ({ pressed }: PressableStateCallbackType) => [sheet.statusTouchBase, pressed && sheet.pressed],
    };
  }, [theme, r]);
}
