import { type ComponentRef, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Image, type Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { ApiError } from '../../api/http';
import type { AdminOrder, Order, OrderStatus, OrderUpdateInput } from '../../api/types';
import { ApiFeedback, LoadingRows } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { OrderStatusBadge, statusLabel } from '../../ui/Shop';
import { SuccessModal } from '../../ui/SuccessModal';
import { formatTableDate, tableDateOptions } from '../../ui/table-date';
import { usePermissions } from '../access/queries';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { EditOrderSheet } from './EditOrderSheet';
import { OrderStatusSheet } from './OrderStatusSheet';
import { orderPaymentDetails } from './payment-details';
import { useAdvanceOrder, useOrder, useUpdateOrder } from './queries';
import { getOrderDueCountdown } from './tasks';
import { useSecondClock } from './use-second-clock';

type Props = {
  open: boolean;
  order?: Order;
  orderId?: string;
  onClose: () => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

function isAdminOrder(order: Order | undefined): order is AdminOrder {
  return !!order && 'notes' in order && typeof order.notes === 'string';
}

/**
 * Bottom sheet displaying full order details, live due countdown, photo, payment summary,
 * and inline status/edit actions without leaving the current screen.
 */
export function OrderDetailsSheet({ open, order: initialOrder, orderId, onClose, returnFocusRef }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const currency = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR' }), [locale]);
  const serialFormat = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, tableDateOptions), [locale]);
  const dueFormat = useMemo(() => new Intl.DateTimeFormat(locale, { ...tableDateOptions, timeZone: 'UTC' }), [locale]);

  const resolvedId = orderId ?? initialOrder?.id ?? '';
  const query = useOrder(open ? resolvedId : '');
  const record = query.data ?? initialOrder;
  const adminRecord = isAdminOrder(record) ? record : undefined;
  const advance = useAdvanceOrder(resolvedId);
  const update = useUpdateOrder(resolvedId);
  const { can } = usePermissions();
  const canEditOrder = can('orders', 'edit');

  const [subSheet, setSubSheet] = useState<'none' | 'status' | 'edit'>('none');
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const [orderUpdatedSuccess, setOrderUpdatedSuccess] = useState<string | null>(null);
  const busy = useRef(false);
  const editBusy = useRef(false);

  const nowMs = useSecondClock(open && !!record && record.status !== 'collected' && record.status !== 'cancelled');
  const countdown = record ? getOrderDueCountdown(record.fulfillmentDate, record.status, nowMs) : null;

  useEffect(() => {
    if (!open) {
      setSubSheet('none');
    }
  }, [open]);

  function openStatusSheet() {
    if (!record) return;
    advance.reset();
    setSubSheet('status');
  }

  function openOrderEditor() {
    if (!record || !('notes' in record)) return;
    update.reset();
    setSubSheet('edit');
  }

  async function selectStatus(status: OrderStatus) {
    if (!record || status === record.status || busy.current || query.isFetching) return;
    busy.current = true;
    try {
      await advance.mutateAsync(status);
      setSubSheet('none');
      setStatusSuccess(status);
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) void query.refetch();
    } finally {
      busy.current = false;
    }
  }

  async function saveOrder(input: OrderUpdateInput) {
    if (!record || editBusy.current || update.isPending) return;
    editBusy.current = true;
    try {
      await update.mutateAsync(input);
      setSubSheet('none');
      setOrderUpdatedSuccess(record.orderNumber);
      onClose();
    } catch {
      // Error is displayed via EditOrderSheet ApiFeedback; draft fields remain preserved.
    } finally {
      editBusy.current = false;
    }
  }

  const footer = record && canEditOrder ? (
    <View style={styles.actions}>
      <View style={styles.actionItem}>
        <Button
          icon="clock"
          disabled={advance.isPending || query.isFetching || update.isPending}
          onPress={openStatusSheet}
        >
          {t('changeOrderStatus')}
        </Button>
      </View>
      {'notes' in record && (
        <View style={styles.actionItem}>
          <Button
            kind="secondary"
            icon="settings"
            disabled={advance.isPending || update.isPending}
            onPress={openOrderEditor}
          >
            {t('editOrder')}
          </Button>
        </View>
      )}
    </View>
  ) : undefined;

  return (
    <>
      <BottomSheet
        open={open && subSheet === 'none'}
        title={record ? t('orderHeading', { number: record.orderNumber }) : t('orderDetails')}
        onClose={onClose}
        dismissDisabled={advance.isPending || update.isPending}
        returnFocusRef={returnFocusRef}
        footer={footer}
      >
        <ApiFeedback error={query.error} retry={() => void query.refetch()} />
        {!record && query.isPending && <LoadingRows count={3} />}

        {record && (
          <View style={styles.body}>
            <View style={styles.sectionCard}>
              <View style={styles.topRow}>
                <View style={styles.titleCluster}>
                  {typeof record.srno === 'number' && (
                    <View style={styles.serialBadge}>
                      <Text style={styles.serialText}>#{serialFormat.format(record.srno)}</Text>
                    </View>
                  )}
                  <Text style={styles.orderNumber}>{record.orderNumber}</Text>
                </View>
                <OrderStatusBadge status={record.status} overdue={record.overdue} />
              </View>

              {adminRecord && (
                <View style={styles.customerRow}>
                  <Icon name="customers" size={16} tint={theme.colors.primary} />
                  <Text style={styles.customerName}>{adminRecord.customerName}</Text>
                </View>
              )}

              <View style={styles.datesRow}>
                <View style={styles.dueChip(countdown?.isOverdue ?? record.overdue)}>
                  <Icon
                    name="calendar"
                    size={14}
                    tint={(countdown?.isOverdue ?? record.overdue) ? theme.colors.danger : theme.colors.primary}
                  />
                  <Text style={styles.dueText(countdown?.isOverdue ?? record.overdue)}>
                    {t('dueDate', { date: formatTableDate(record.fulfillmentDate, dueFormat) ?? '—' })}
                  </Text>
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
              </View>
              <Text style={styles.metaText}>
                {t('createdOn', { date: formatTableDate(record.createdAt, dateFormat) ?? '—' })}
              </Text>
            </View>

            {!!record.thumbnailImage && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{t('orderPhoto')}</Text>
                <Image source={{ uri: record.thumbnailImage }} style={styles.thumbImage} resizeMode="cover" />
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{t('paymentDetails')}</Text>
              <View style={styles.paymentGrid}>
                {orderPaymentDetails(record, currency, t).map(({ label, value }) => (
                  <View key={label} style={styles.paymentCell}>
                    <Text style={styles.cellLabel}>{t(label)}</Text>
                    <Text style={styles.cellValue}>{value}</Text>
                  </View>
                ))}
              </View>
            </View>

            {adminRecord && !!adminRecord.notes && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{t('notes')}</Text>
                <Text style={styles.notes}>{adminRecord.notes}</Text>
              </View>
            )}
          </View>
        )}
      </BottomSheet>

      <OrderStatusSheet
        open={open && subSheet === 'status'}
        onClose={() => { if (!busy.current) setSubSheet('none'); }}
        currentStatus={record?.status}
        pending={advance.isPending}
        error={advance.error}
        onSelect={(status) => void selectStatus(status)}
      />

      <EditOrderSheet
        open={open && subSheet === 'edit'}
        order={adminRecord}
        pending={update.isPending}
        error={update.error}
        onClose={() => { if (!editBusy.current) setSubSheet('none'); }}
        onSave={saveOrder}
        onResetError={() => update.reset()}
      />

      <SuccessModal
        open={!!statusSuccess}
        title={t('statusSaved')}
        message={statusSuccess ? t('statusUpdatedMessage', { status: t(statusLabel[statusSuccess]) }) : ''}
        actionLabel={t('done')}
        onConfirm={() => setStatusSuccess(null)}
      />
      <SuccessModal
        open={!!orderUpdatedSuccess}
        title={t('orderUpdated')}
        message={orderUpdatedSuccess ?? ''}
        actionLabel={t('done')}
        onConfirm={() => setOrderUpdatedSuccess(null)}
      />
    </>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      body: { gap: r.ms(12) },
      sectionCard: {
        gap: r.ms(10),
        padding: r.ms(12),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: r.ms(8),
      },
      titleCluster: { flexDirection: 'row', alignItems: 'center', gap: r.ms(8) },
      serialBadge: {
        paddingHorizontal: r.ms(9),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(8),
        backgroundColor: theme.colors.blush,
      },
      serialText: {
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.primary,
        fontVariant: ['tabular-nums'],
      },
      orderNumber: { fontSize: r.fs(18), fontWeight: '700', color: theme.colors.text },
      customerRow: { flexDirection: 'row', alignItems: 'center', gap: r.ms(8) },
      customerName: { fontSize: r.fs(15), fontWeight: '600', color: theme.colors.text },
      datesRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: r.ms(8),
        paddingTop: r.ms(8),
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
      },
      chipBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(4),
        borderRadius: r.ms(999),
      },
      chipTextBase: { fontSize: r.fs(12), fontWeight: '700', fontVariant: ['tabular-nums'] },
      metaText: { fontSize: r.fs(12.5), color: theme.colors.textMuted },
      sectionTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      thumbImage: {
        width: r.ms(120),
        height: r.ms(120),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.blush,
      },
      paymentGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(8),
      },
      paymentCell: {
        flexGrow: 1,
        minWidth: 120,
        padding: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.surface,
        gap: r.ms(3),
      },
      cellLabel: { fontSize: r.fs(11.5), fontWeight: '600', color: theme.colors.textMuted },
      cellValue: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text, fontVariant: ['tabular-nums'] },
      notes: { fontSize: r.fs(14), lineHeight: r.ms(20), color: theme.colors.text },
      actions: { flexDirection: 'row', gap: r.ms(10) },
      actionItem: { flex: 1 },
    });

    return {
      ...sheet,
      dueChip: (overdue: boolean) => [
        sheet.chipBase,
        { backgroundColor: overdue ? theme.colors.dangerSurface : theme.colors.blush },
      ],
      dueText: (overdue: boolean) => [
        sheet.chipTextBase,
        { color: overdue ? theme.colors.danger : theme.colors.primary },
      ],
      countdownChip: (isOverdue: boolean, urgent: boolean) => [
        sheet.chipBase,
        {
          backgroundColor: isOverdue
            ? theme.colors.dangerSurface
            : urgent
              ? (theme.isDark ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7')
              : theme.colors.blush,
        },
      ],
      countdownText: (isOverdue: boolean, urgent: boolean) => [
        sheet.chipTextBase,
        { color: isOverdue ? theme.colors.danger : urgent ? theme.colors.warning : theme.colors.primary },
      ],
    };
  }, [theme, r]);
}
