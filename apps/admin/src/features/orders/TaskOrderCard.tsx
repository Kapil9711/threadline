import { Link } from 'expo-router';
import { type ComponentRef, type RefObject, useMemo, useRef, useState } from 'react';
import { Image, Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Order } from '../../api/types';
import { Icon } from '../../ui/Icon';
import { OrderStatusBadge, Panel, statusLabel } from '../../ui/Shop';
import { formatTableDate } from '../../ui/table-date';
import { usePreferences } from '../preferences/Provider';
import { orderPaymentDetails } from './payment-details';
import { getOrderDueCountdown } from './tasks';
import { useSecondClock } from './use-second-clock';

type StatusTrigger = RefObject<ComponentRef<typeof Pressable> | null>;

/**
 * Redesigned task order card highlighting serial number, order number, status action,
 * customer name, promised due date, live overdue countdown, optional thumbnail, payment strip, and notes.
 */
export function TaskOrderCard({ order, serialNumbers, currency, dates, dueDates, onPress, onChangeStatus }: {
  order: Order;
  serialNumbers: Intl.NumberFormat;
  currency: Intl.NumberFormat;
  dates: Intl.DateTimeFormat;
  dueDates: Intl.DateTimeFormat;
  onPress?: (trigger: StatusTrigger) => void;
  onChangeStatus?: (trigger: StatusTrigger) => void;
}) {
  const { t } = usePreferences();
  const { theme } = useTheme();
  const [focused, setFocused] = useState<'order' | 'status'>();
  const nowMs = useSecondClock(order.status !== 'collected' && order.status !== 'cancelled');
  const countdown = getOrderDueCountdown(order.fulfillmentDate, order.status, nowMs);
  const styles = useStyles(focused, countdown?.isOverdue ?? order.overdue);
  const orderTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const statusTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const serial = order.srno == null ? undefined : serialNumbers.format(order.srno);
  const badge = <OrderStatusBadge status={order.status} overdue={order.overdue} />;
  const paymentItems = orderPaymentDetails(order, currency, t);
  const dueText = formatTableDate(order.fulfillmentDate, dueDates) ?? '—';
  const createdText = formatTableDate(order.createdAt, dates) ?? '—';

  const orderHeaderControl = (
    <Pressable
      ref={orderTrigger}
      accessibilityRole="button"
      accessibilityLabel={[
        t('viewOrderNumber', { number: order.orderNumber }),
        `${t('serialNumber')} ${serial ?? '—'}`,
      ].join('. ')}
      onPress={onPress ? () => onPress(orderTrigger) : undefined}
      onFocus={() => setFocused('order')}
      onBlur={() => setFocused(undefined)}
      style={styles.orderLink}
    >
      <View style={styles.serialBadge}>
        <Text style={styles.serial}>{serial == null ? '—' : `#${serial}`}</Text>
      </View>
      <Text style={styles.orderNumber}>{order.orderNumber}</Text>
      <View aria-hidden>
        <Icon name="chevronRight" size={styles.chevronSize} tint={theme.colors.textMuted} />
      </View>
    </Pressable>
  );

  return (
    <Panel style={styles.card}>
      <View style={styles.header}>
        {onPress ? orderHeaderControl : (
          <Link href={{ pathname: '/orders/[id]', params: { id: order.id } }} push asChild>
            {orderHeaderControl}
          </Link>
        )}

        {onChangeStatus ? (
          <Pressable
            ref={statusTrigger}
            accessibilityRole="button"
            accessibilityLabel={[
              t('changeOrderStatus'),
              order.orderNumber,
              t(statusLabel[order.status]),
              order.overdue ? t('overdue') : undefined,
            ].filter(Boolean).join('. ')}
            onPress={() => onChangeStatus(statusTrigger)}
            onFocus={() => setFocused('status')}
            onBlur={() => setFocused(undefined)}
            style={styles.statusButton}
          >
            {badge}
            <View aria-hidden>
              <Icon name="chevronDown" size={styles.chevronSize} tint={theme.colors.textMuted} />
            </View>
          </Pressable>
        ) : (
          badge
        )}
      </View>

      <View style={styles.summaryRow}>
        {!!order.thumbnailImage && (
          <Image source={{ uri: order.thumbnailImage }} style={styles.thumb} resizeMode="cover" />
        )}
        <View style={styles.summaryMeta}>
          {'customerName' in order && (
            <View style={styles.metaLine}>
              <Icon name="customers" size={14} tint={theme.colors.primary} />
              <Text numberOfLines={1} style={styles.customerName}>{order.customerName}</Text>
            </View>
          )}
          <View style={styles.metaPills}>
            <View style={styles.dueChip}>
              <Icon name="calendar" size={13} tint={order.overdue ? theme.colors.danger : theme.colors.primary} />
              <Text style={styles.dueText}>{dueText}</Text>
            </View>
            {countdown && (
              <View style={styles.countdownChip(countdown.isOverdue, countdown.urgent)}>
                <Icon
                  name="clock"
                  size={13}
                  tint={countdown.isOverdue ? theme.colors.danger : countdown.urgent ? theme.colors.warning : theme.colors.primary}
                />
                <Text style={styles.countdownText(countdown.isOverdue, countdown.urgent)}>
                  {t(countdown.isOverdue ? 'overdueByCountdown' : 'dueInCountdown', { time: countdown.formatted })}
                </Text>
              </View>
            )}
            <Text style={styles.createdText}>{createdText}</Text>
          </View>
        </View>
      </View>

      <View style={styles.paymentStrip}>
        {paymentItems.map(({ label, value }) => (
          <View key={label} style={styles.paymentField}>
            <Text style={styles.label}>{t(label)}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>

      {'notes' in order && !!order.notes && (
        <View style={styles.notes}>
          <Text style={styles.label}>{t('orderNotes')}</Text>
          <Text numberOfLines={2} style={styles.notesText}>{order.notes}</Text>
        </View>
      )}
    </Panel>
  );
}

export function TaskOrderSkeletons({ staff }: { staff: boolean }) {
  const styles = useStyles();
  const { t } = usePreferences();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={styles.skeletonList}>
      {[0, 1, 2].map((index) => (
        <View key={index} aria-hidden>
          <Panel style={styles.card}>
            <View style={styles.header}>
              <View style={styles.skeletonTitle} />
              <View style={styles.skeletonStatus} />
            </View>
            <View style={styles.paymentStrip}>
              {Array.from({ length: staff ? 4 : 3 }, (_, field) => (
                <View key={field} style={styles.paymentField}>
                  <View style={styles.skeletonLabel} />
                  <View style={styles.skeletonValue} />
                </View>
              ))}
            </View>
          </Panel>
        </View>
      ))}
    </View>
  );
}

function useStyles(focused?: 'order' | 'status', overdue = false) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const { font, icon, padding, radius, spacing } = r.tokens;
    const sheet = StyleSheet.create({
      card: { gap: spacing.sm, padding: padding.md, borderRadius: radius.lg },
      header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
      control: {
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        borderRadius: radius.sm,
        borderWidth: 1,
        paddingHorizontal: padding.xs,
      },
      orderLink: { flexShrink: 1 },
      serialBadge: {
        backgroundColor: theme.colors.blush,
        borderRadius: radius.sm,
        paddingHorizontal: padding.sm,
        paddingVertical: r.ms(3),
      },
      serial: {
        color: theme.colors.primary,
        fontSize: font.xs,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
      },
      orderNumber: { color: theme.colors.text, fontSize: font.lg, fontWeight: '700', flexShrink: 1 },
      summaryRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        paddingTop: spacing.xs,
      },
      thumb: {
        width: r.ms(64),
        height: r.ms(64),
        borderRadius: radius.md,
        backgroundColor: theme.colors.blush,
        flexShrink: 0,
      },
      summaryMeta: { flex: 1, minWidth: 0, gap: r.ms(6) },
      metaLine: { flexDirection: 'row', alignItems: 'center', gap: r.ms(6) },
      customerName: { color: theme.colors.text, fontSize: font.md, fontWeight: '700', flexShrink: 1 },
      metaPills: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: r.ms(6) },
      dueChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
        backgroundColor: overdue ? theme.colors.dangerSurface : theme.colors.blush,
      },
      dueText: {
        fontSize: font.xs,
        fontWeight: '700',
        color: overdue ? theme.colors.danger : theme.colors.primary,
      },
      countdownChipBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
      },
      countdownTextBase: {
        fontSize: font.xs,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
      },
      createdText: { fontSize: font.xs, color: theme.colors.textMuted },
      paymentStrip: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.md,
        backgroundColor: theme.colors.background,
        borderRadius: radius.md,
        paddingVertical: padding.sm,
        paddingHorizontal: padding.sm,
      },
      paymentField: { minWidth: 72, gap: r.ms(2) },
      label: { color: theme.colors.textMuted, fontSize: font.xs, fontWeight: '600' },
      value: { color: theme.colors.text, fontSize: font.sm, fontWeight: '700', fontVariant: ['tabular-nums'] },
      notes: {
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        paddingTop: spacing.xs,
        gap: r.ms(2),
      },
      notesText: { color: theme.colors.textMuted, fontSize: font.sm },
      skeletonList: { gap: spacing.md },
      placeholder: { backgroundColor: theme.isDark ? theme.colors.border : theme.colors.blush, borderRadius: radius.sm },
      skeletonTitle: { width: '42%', height: 36 },
      skeletonStatus: { width: '24%', height: r.ms(24) },
      skeletonLabel: { width: '55%', height: font.xs },
      skeletonValue: { width: '75%', height: font.sm },
      pressed: { backgroundColor: theme.colors.blush },
    });

    function control(role: 'order' | 'status') {
      return ({ pressed }: PressableStateCallbackType) => [
        sheet.control,
        role === 'order' && sheet.orderLink,
        { borderColor: focused === role ? theme.colors.primary : 'transparent' },
        pressed && sheet.pressed,
      ];
    }

    return {
      ...sheet,
      countdownChip: (isOverdue: boolean, urgent: boolean) => [
        sheet.countdownChipBase,
        {
          backgroundColor: isOverdue
            ? theme.colors.dangerSurface
            : urgent
              ? (theme.isDark ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7')
              : theme.colors.blush,
        },
      ],
      countdownText: (isOverdue: boolean, urgent: boolean) => [
        sheet.countdownTextBase,
        { color: isOverdue ? theme.colors.danger : urgent ? theme.colors.warning : theme.colors.primary },
      ],
      orderLink: control('order'),
      statusButton: control('status'),
      chevronSize: icon.xs,
      skeletonTitle: [sheet.placeholder, sheet.skeletonTitle],
      skeletonStatus: [sheet.placeholder, sheet.skeletonStatus],
      skeletonLabel: [sheet.placeholder, sheet.skeletonLabel],
      skeletonValue: [sheet.placeholder, sheet.skeletonValue],
    };
  }, [theme, r, focused, overdue]);
}
