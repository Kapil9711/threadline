import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Image, type Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { ApiError } from '../../../api/http';
import type { OrderStatus, OrderUpdateInput } from '../../../api/types';
import { usePermissions } from '../../../features/access/queries';
import { EditOrderSheet } from '../../../features/orders/EditOrderSheet';
import { OrderStatusSheet } from '../../../features/orders/OrderStatusSheet';
import { orderPaymentDetails } from '../../../features/orders/payment-details';
import { useAdvanceOrder, useOrder, useUpdateOrder } from '../../../features/orders/queries';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { OrderStatusBadge, Panel, ShopScreen, statusLabel } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';
import { formatTableDate, tableDateOptions } from '../../../ui/table-date';

/**
 * Structured order details screen showing summary, photo, payment breakdown, notes, and actions.
 */
export default function OrderDetails() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const currency = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'INR' }), [locale]);
  const serialFormat = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, tableDateOptions), [locale]);
  const dueFormat = useMemo(() => new Intl.DateTimeFormat(locale, { ...tableDateOptions, timeZone: 'UTC' }), [locale]);

  const order = useOrder(id);
  const advance = useAdvanceOrder(id);
  const update = useUpdateOrder(id);
  const busy = useRef(false);
  const editBusy = useRef(false);
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [statusSuccess, setStatusSuccess] = useState<OrderStatus | null>(null);
  const record = order.data;
  const { can } = usePermissions();
  const canEditOrder = can('orders', 'edit');

  function openStatusSheet() {
    if (!record) return;
    advance.reset();
    setSheetOpen(true);
  }

  function openOrderEditor() {
    if (!record || !('notes' in record)) return;
    update.reset();
    setEditOpen(true);
  }

  async function selectStatus(status: OrderStatus) {
    if (!record || status === record.status || busy.current || order.isFetching) return;
    busy.current = true;
    try {
      await advance.mutateAsync(status);
      setSheetOpen(false);
      setStatusSuccess(status);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) void order.refetch();
    } finally {
      busy.current = false;
    }
  }

  async function saveOrder(input: OrderUpdateInput) {
    if (!record || editBusy.current || update.isPending) return;
    editBusy.current = true;
    try {
      await update.mutateAsync(input);
      setEditOpen(false);
    } catch {
      // Error is displayed via update.error; draft fields remain preserved.
    } finally {
      editBusy.current = false;
    }
  }

  return (
    <ShopScreen
      title={record ? t('orderHeading', { number: record.orderNumber }) : t('orderDetails')}
      subtitle={record && 'customerName' in record ? record.customerName : undefined}
      compact
      refreshing={order.isFetching && !!record}
      onRefresh={() => void order.refetch()}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/orders'))}
      backDisabled={advance.isPending || update.isPending}
    >
      <ApiFeedback error={order.error} retry={() => void order.refetch()} />
      {!record && order.isPending && <LoadingRows count={3} />}

      {record && (
        <>
          <Panel style={styles.card}>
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

            {'customerName' in record && (
              <View style={styles.customerRow}>
                <Icon name="customers" size={16} tint={theme.colors.primary} />
                <Text style={styles.customerName}>{record.customerName}</Text>
              </View>
            )}

            <View style={styles.datesRow}>
              <View style={styles.dueChip(record.overdue)}>
                <Icon
                  name="calendar"
                  size={14}
                  tint={record.overdue ? theme.colors.danger : theme.colors.primary}
                />
                <Text style={styles.dueText(record.overdue)}>
                  {t('dueDate', { date: formatTableDate(record.fulfillmentDate, dueFormat) ?? '—' })}
                </Text>
              </View>
              <Text style={styles.metaText}>
                {t('createdOn', { date: formatTableDate(record.createdAt, dateFormat) ?? '—' })}
              </Text>
            </View>
          </Panel>

          {!!record.thumbnailImage && (
            <Panel style={styles.card}>
              <Text style={styles.sectionTitle}>{t('orderPhoto')}</Text>
              <Image source={{ uri: record.thumbnailImage }} style={styles.thumbImage} resizeMode="cover" />
            </Panel>
          )}

          <Panel style={styles.card}>
            <Text style={styles.sectionTitle}>{t('paymentDetails')}</Text>
            <View style={styles.paymentGrid}>
              {orderPaymentDetails(record, currency, t).map(({ label, value }) => (
                <View key={label} style={styles.paymentCell}>
                  <Text style={styles.cellLabel}>{t(label)}</Text>
                  <Text style={styles.cellValue}>{value}</Text>
                </View>
              ))}
            </View>
          </Panel>

          {'notes' in record && !!record.notes && (
            <Panel style={styles.card}>
              <Text style={styles.sectionTitle}>{t('notes')}</Text>
              <Text style={styles.notes}>{record.notes}</Text>
            </Panel>
          )}

          {update.isSuccess && !editOpen && <EmptyState>{t('orderUpdated')}</EmptyState>}

          {canEditOrder && (
            <View style={styles.actions}>
              <Button
                ref={trigger}
                icon="clock"
                disabled={advance.isPending || order.isFetching || update.isPending}
                onPress={openStatusSheet}
              >
                {t('changeOrderStatus')}
              </Button>
              {'notes' in record && (
                <Button
                  kind="secondary"
                  icon="settings"
                  disabled={advance.isPending || update.isPending}
                  onPress={openOrderEditor}
                >
                  {t('editOrder')}
                </Button>
              )}
            </View>
          )}
        </>
      )}

      <OrderStatusSheet
        open={sheetOpen}
        onClose={() => { if (!busy.current) setSheetOpen(false); }}
        returnFocusRef={trigger}
        currentStatus={record?.status}
        pending={advance.isPending}
        error={advance.error}
        onSelect={(status) => void selectStatus(status)}
      />
      <EditOrderSheet
        open={editOpen}
        order={record && 'notes' in record ? record : undefined}
        pending={update.isPending}
        error={update.error}
        onClose={() => { if (!editBusy.current) setEditOpen(false); }}
        onSave={saveOrder}
        onResetError={update.reset}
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
      card: { gap: r.ms(12) },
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
        justifyContent: 'space-between',
        gap: r.ms(8),
        paddingTop: r.ms(8),
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
      },
      dueChipBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(4),
        borderRadius: r.ms(999),
      },
      dueTextBase: { fontSize: r.fs(12.5), fontWeight: '700' },
      metaText: { fontSize: r.fs(12.5), color: theme.colors.textMuted },
      sectionTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      thumbImage: {
        width: r.ms(128),
        height: r.ms(128),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.blush,
      },
      paymentGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(10),
      },
      paymentCell: {
        flexGrow: 1,
        minWidth: 130,
        padding: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.background,
        gap: r.ms(3),
      },
      cellLabel: { fontSize: r.fs(11.5), fontWeight: '600', color: theme.colors.textMuted },
      cellValue: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text, fontVariant: ['tabular-nums'] },
      notes: { fontSize: r.fs(14), lineHeight: r.ms(20), color: theme.colors.text },
      actions: { flexDirection: 'row', flexWrap: 'wrap', gap: r.ms(10) },
    });

    return {
      card: sheet.card,
      topRow: sheet.topRow,
      titleCluster: sheet.titleCluster,
      serialBadge: sheet.serialBadge,
      serialText: sheet.serialText,
      orderNumber: sheet.orderNumber,
      customerRow: sheet.customerRow,
      customerName: sheet.customerName,
      datesRow: sheet.datesRow,
      dueChip: (overdue: boolean) => [
        sheet.dueChipBase,
        { backgroundColor: overdue ? theme.colors.dangerSurface : theme.colors.blush },
      ],
      dueText: (overdue: boolean) => [
        sheet.dueTextBase,
        { color: overdue ? theme.colors.danger : theme.colors.primary },
      ],
      metaText: sheet.metaText,
      sectionTitle: sheet.sectionTitle,
      thumbImage: sheet.thumbImage,
      paymentGrid: sheet.paymentGrid,
      paymentCell: sheet.paymentCell,
      cellLabel: sheet.cellLabel,
      cellValue: sheet.cellValue,
      notes: sheet.notes,
      actions: sheet.actions,
    };
  }, [theme, r]);
}
