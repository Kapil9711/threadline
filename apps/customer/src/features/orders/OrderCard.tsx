import { useMemo } from 'react';
import { Image, Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Order, OrderStatus, PaymentStatus } from '../../api/types';
import { Icon, type IconName } from '../../ui/Icon';

export const statusMeta: Record<OrderStatus, { label: string; icon: IconName }> = {
  received: { label: 'Received', icon: 'orders' },
  in_progress: { label: 'In Progress', icon: 'clock' },
  ready: { label: 'Ready for Pickup', icon: 'check' },
  collected: { label: 'Collected', icon: 'store' },
  cancelled: { label: 'Cancelled', icon: 'close' },
};

export const paymentLabel: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
};

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate.length <= 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatPaise(paise: number | null | undefined): string | null {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) return null;
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

type OrderCardProps = {
  order: Order;
  onPress: () => void;
};

/**
 * Summary card for a single customer order with status pill, delivery date, notes, and billing summary.
 */
export function OrderCard({ order, onPress }: OrderCardProps) {
  const styles = useStyles(order.status, order.overdue);
  const { theme } = useTheme();
  const meta = statusMeta[order.status];
  const totalFormatted = formatPaise(order.totalAmount);
  const paidFormatted = formatPaise(order.paymentAmount);
  const balanceDue =
    typeof order.totalAmount === 'number'
      ? formatPaise(Math.max(0, order.totalAmount - (order.paymentAmount ?? 0)))
      : null;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.numberGroup}>
          {typeof order.srno === 'number' && (
            <View style={styles.srnoPill}>
              <Text style={styles.srnoText}>#{order.srno}</Text>
            </View>
          )}
          <Text style={styles.orderNumber}>{order.orderNumber}</Text>
        </View>
        <View style={styles.statusPill}>
          <Icon name={meta.icon} size={13} tint={styles.statusTint} />
          <Text style={styles.statusText}>
            {meta.label}{order.overdue ? ' · Overdue' : ''}
          </Text>
        </View>
      </View>

      {(!!order.thumbnailImage || !!order.notes) && (
        <View style={styles.bodyRow}>
          {!!order.thumbnailImage && (
            <Image source={{ uri: order.thumbnailImage }} style={styles.thumb} resizeMode="cover" />
          )}
          {!!order.notes && (
            <Text numberOfLines={3} style={styles.notes}>
              {order.notes}
            </Text>
          )}
        </View>
      )}

      {(totalFormatted || paidFormatted) && (
        <View style={styles.billingRow}>
          {totalFormatted && (
            <View style={styles.billingItem}>
              <Text style={styles.metaLabel}>Total</Text>
              <Text style={styles.billingAmount}>{totalFormatted}</Text>
            </View>
          )}
          {paidFormatted && (
            <View style={styles.billingItem}>
              <Text style={styles.metaLabel}>Paid</Text>
              <Text style={styles.billingAmount}>{paidFormatted}</Text>
            </View>
          )}
          {balanceDue && order.paymentStatus !== 'paid' && (
            <View style={styles.billingItem}>
              <Text style={styles.metaLabel}>Due</Text>
              <Text style={styles.dueAmount}>{balanceDue}</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.bottomRow}>
        <View style={styles.metaGroup}>
          <Text style={styles.metaLabel}>Delivery: </Text>
          <Text style={styles.metaValue}>{formatShortDate(order.fulfillmentDate)}</Text>
        </View>
        <View style={styles.rightMeta}>
          <Text style={styles.paymentText}>
            {paymentLabel[order.paymentStatus]}{order.paymentMode ? ` · ${order.paymentMode}` : ''}
          </Text>
          <Icon name="chevronRight" size={16} tint={theme.colors.textMuted} />
        </View>
      </View>
    </Pressable>
  );
}

function useStyles(status: OrderStatus, overdue: boolean) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const statusBg =
      overdue || status === 'cancelled'
        ? theme.colors.dangerSurface
        : status === 'in_progress'
          ? theme.colors.progressSurface
          : status === 'received'
            ? theme.colors.blush
            : theme.colors.readySurface;

    const statusTint =
      overdue || status === 'cancelled'
        ? theme.colors.danger
        : status === 'ready' || status === 'collected'
          ? '#2B5B3A'
          : status === 'in_progress'
            ? '#6B4A14'
            : theme.colors.primary;

    const sheet = StyleSheet.create({
      cardBase: {
        backgroundColor: theme.colors.surface,
        borderRadius: r.ms(18),
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: r.ms(16),
        gap: r.ms(10),
        shadowColor: '#2D202C',
        shadowOpacity: theme.isDark ? 0.24 : 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      },
      pressed: { opacity: 0.86 },
      topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(8),
      },
      numberGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
      },
      srnoPill: {
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(8),
        backgroundColor: theme.colors.blush,
      },
      srnoText: {
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.primary,
        fontVariant: ['tabular-nums'],
      },
      orderNumber: {
        fontSize: r.fs(16),
        fontWeight: '700',
        color: theme.colors.text,
      },
      statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(5),
        borderRadius: r.ms(999),
        backgroundColor: statusBg,
      },
      statusText: {
        fontSize: r.fs(11.5),
        fontWeight: '700',
        color: statusTint,
      },
      bodyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
      },
      thumb: {
        width: r.ms(54),
        height: r.ms(54),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.blush,
      },
      notes: {
        flex: 1,
        fontSize: r.fs(13.5),
        lineHeight: r.ms(19),
        color: theme.colors.textMuted,
      },
      billingRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(16),
        paddingVertical: r.ms(6),
        paddingHorizontal: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.background,
      },
      billingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
      },
      billingAmount: {
        fontSize: r.fs(13),
        fontWeight: '700',
        color: theme.colors.text,
        fontVariant: ['tabular-nums'],
      },
      dueAmount: {
        fontSize: r.fs(13),
        fontWeight: '700',
        color: theme.colors.danger,
        fontVariant: ['tabular-nums'],
      },
      bottomRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: r.ms(6),
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        gap: r.ms(8),
      },
      metaGroup: { flexDirection: 'row', alignItems: 'center' },
      metaLabel: { fontSize: r.fs(12.5), color: theme.colors.textMuted },
      metaValue: { fontSize: r.fs(12.5), fontWeight: '700', color: theme.colors.text },
      rightMeta: { flexDirection: 'row', alignItems: 'center', gap: r.ms(4) },
      paymentText: { fontSize: r.fs(12), fontWeight: '600', color: theme.colors.textMuted },
    });

    return {
      card: ({ pressed }: PressableStateCallbackType) => [sheet.cardBase, pressed && sheet.pressed],
      topRow: sheet.topRow,
      numberGroup: sheet.numberGroup,
      srnoPill: sheet.srnoPill,
      srnoText: sheet.srnoText,
      orderNumber: sheet.orderNumber,
      statusPill: sheet.statusPill,
      statusText: sheet.statusText,
      statusTint,
      bodyRow: sheet.bodyRow,
      thumb: sheet.thumb,
      notes: sheet.notes,
      billingRow: sheet.billingRow,
      billingItem: sheet.billingItem,
      billingAmount: sheet.billingAmount,
      dueAmount: sheet.dueAmount,
      bottomRow: sheet.bottomRow,
      metaGroup: sheet.metaGroup,
      metaLabel: sheet.metaLabel,
      metaValue: sheet.metaValue,
      rightMeta: sheet.rightMeta,
      paymentText: sheet.paymentText,
    };
  }, [theme, r, status, overdue]);
}
