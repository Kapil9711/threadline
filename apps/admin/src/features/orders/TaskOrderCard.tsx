import { Link } from 'expo-router';
import { type ComponentRef, type RefObject, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Order } from '../../api/types';
import { Icon } from '../../ui/Icon';
import { OrderStatusBadge, Panel, statusLabel } from '../../ui/Shop';
import { formatTableDate } from '../../ui/table-date';
import { usePreferences } from '../preferences/Provider';
import { orderPaymentDetails } from './payment-details';

type StatusTrigger = RefObject<ComponentRef<typeof Pressable> | null>;

export function TaskOrderCard({ order, serialNumbers, currency, dates, dueDates, onChangeStatus }: {
  order: Order;
  serialNumbers: Intl.NumberFormat;
  currency: Intl.NumberFormat;
  dates: Intl.DateTimeFormat;
  dueDates: Intl.DateTimeFormat;
  onChangeStatus?: (trigger: StatusTrigger) => void;
}) {
  const { t } = usePreferences();
  const [focused, setFocused] = useState<'order' | 'status'>();
  const styles = useStyles(focused);
  const statusTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const serial = order.srno == null ? undefined : serialNumbers.format(order.srno);
  const badge = <OrderStatusBadge status={order.status} overdue={order.overdue} />;
  const orderDetails = [
    ...('customerName' in order ? [{ label: 'customer', value: order.customerName }] as const : []),
    { label: 'fulfillmentLabel', value: formatTableDate(order.fulfillmentDate, dueDates) ?? '—' },
    { label: 'createdDate', value: formatTableDate(order.createdAt, dates) ?? '—' },
    ...('updatedAt' in order ? [{ label: 'updatedDate', value: formatTableDate(order.updatedAt, dates) ?? '—' }] as const : []),
    ...orderPaymentDetails(order, currency, t),
  ] as const;

  return <Panel style={styles.card}>
    <View style={styles.header}>
      <Link href={{ pathname: '/orders/[id]', params: { id: order.id } }} push asChild>
        <Pressable accessibilityLabel={[
          t('viewOrderNumber', { number: order.orderNumber }), `${t('serialNumber')} ${serial ?? '—'}`,
        ].join('. ')} onFocus={() => setFocused('order')} onBlur={() => setFocused(undefined)} style={styles.orderLink}>
          <Text style={styles.serial}>{serial == null ? `${t('serialNumber')} —` : `#${serial}`}</Text>
          <Text style={styles.orderNumber}>{order.orderNumber}</Text>
          <View aria-hidden><Icon name="chevronRight" size={styles.chevronSize} /></View>
        </Pressable>
      </Link>
      {onChangeStatus ? (
        <Pressable ref={statusTrigger} accessibilityRole="button"
          accessibilityLabel={[t('changeOrderStatus'), order.orderNumber, t(statusLabel[order.status]),
            order.overdue ? t('overdue') : undefined].filter(Boolean).join('. ')}
          onPress={() => onChangeStatus(statusTrigger)} onFocus={() => setFocused('status')}
          onBlur={() => setFocused(undefined)} style={styles.statusButton}>
          {badge}
          <View aria-hidden><Icon name="chevronDown" size={styles.chevronSize} /></View>
        </Pressable>
      ) : badge}
    </View>
    <View style={styles.details}>
      {orderDetails.map(({ label, value }) => (
        <View key={label} style={styles.field}>
          <Text style={styles.label}>{t(label)}</Text>
          <Text style={styles.value}>{value}</Text>
        </View>
      ))}
    </View>
    {'notes' in order && !!order.notes && <View style={styles.notes}>
      <Text style={styles.label}>{t('orderNotes')}</Text>
      <Text style={styles.value}>{order.notes}</Text>
    </View>}
  </Panel>;
}

export function TaskOrderSkeletons({ staff }: { staff: boolean }) {
  const styles = useStyles();
  const { t } = usePreferences();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={styles.skeletonList}>
    {[0, 1, 2].map(index => (
      <View key={index} aria-hidden>
        <Panel style={styles.card}>
          <View style={styles.header}>
            <View style={styles.skeletonTitle} />
            <View style={styles.skeletonStatus} />
          </View>
          <View style={styles.details}>
            {Array.from({ length: staff ? 8 : 6 }, (_, field) => (
              <View key={field} style={styles.field}>
                <View style={styles.skeletonLabel} />
                <View style={styles.skeletonValue} />
              </View>
            ))}
          </View>
        </Panel>
      </View>
    ))}
  </View>;
}

function useStyles(focused?: 'order' | 'status') {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const { font, icon, padding, radius, spacing } = r.tokens;
    const sheet = StyleSheet.create({
      card: { gap: spacing.md, padding: padding.md, borderRadius: radius.lg },
      header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
      control: {
        minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        borderRadius: radius.sm, borderWidth: 1, paddingHorizontal: padding.xs,
      },
      orderLink: { flexShrink: 1 },
      serial: {
        color: theme.colors.text, backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
        borderRadius: radius.sm, paddingHorizontal: padding.sm, paddingVertical: padding.xs,
        fontSize: font.xs, fontWeight: '700', fontVariant: ['tabular-nums'],
      },
      orderNumber: { color: theme.colors.primary, fontSize: font.lg, fontWeight: '700', flexShrink: 1 },
      details: {
        flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.md,
        borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: padding.md,
      },
      field: { flexBasis: r.isCompact ? '45%' : '22%', minWidth: 0, gap: spacing.xs },
      label: { color: theme.colors.textMuted, fontSize: font.sm, fontWeight: '600' },
      value: { color: theme.colors.text, fontSize: font.md },
      notes: { backgroundColor: theme.colors.background, borderRadius: radius.sm, padding: padding.sm, gap: spacing.xs },
      skeletonList: { gap: spacing.md },
      placeholder: { backgroundColor: theme.isDark ? theme.colors.border : theme.colors.blush, borderRadius: radius.sm },
      skeletonTitle: { width: '42%', height: 44 },
      skeletonStatus: { width: '24%', height: r.ms(24) },
      skeletonLabel: { width: '55%', height: font.sm },
      skeletonValue: { width: '75%', height: font.md },
      pressed: { backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush },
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
      orderLink: control('order'),
      statusButton: control('status'),
      chevronSize: icon.xs,
      skeletonTitle: [sheet.placeholder, sheet.skeletonTitle],
      skeletonStatus: [sheet.placeholder, sheet.skeletonStatus],
      skeletonLabel: [sheet.placeholder, sheet.skeletonLabel],
      skeletonValue: [sheet.placeholder, sheet.skeletonValue],
    };
  }, [theme, r, focused]);
}
