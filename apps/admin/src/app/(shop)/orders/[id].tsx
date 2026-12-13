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
import { OrderRow, Panel, ShopScreen, statusLabel } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';

export default function OrderDetails() {
  const styles = useStyles();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = usePreferences();
  const currency = useMemo(() => new Intl.NumberFormat(formattingLocales[language], { style: 'currency', currency: 'INR' }), [language]);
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

  return <ShopScreen title={record ? t('orderHeading', { number: record.orderNumber }) : t('orderDetails')}
    subtitle={record && 'customerName' in record ? record.customerName : undefined} compact
    onBack={() => router.canGoBack() ? router.back() : router.replace('/orders')} backDisabled={advance.isPending || update.isPending}>
    <ApiFeedback error={order.error} retry={() => void order.refetch()} />
    {!record && order.isPending && <LoadingRows count={2} />}
    {record && <Panel>
      <OrderRow order={record} />
      {!!record.thumbnailImage && (
        <View style={styles.thumbWrap}>
          <Text style={styles.notesTitle}>{t('orderPhoto')}</Text>
          <Image source={{ uri: record.thumbnailImage }} style={styles.thumbImage} resizeMode="cover" />
        </View>
      )}
      <View style={styles.paymentSummary}>
        {orderPaymentDetails(record, currency, t).map(({ label, value }) => (
          <View key={label} style={styles.paymentField}>
            <Text style={styles.notesTitle}>{t(label)}</Text>
            <Text style={styles.notes}>{value}</Text>
          </View>
        ))}
      </View>
      {'notes' in record && !!record.notes && <>
        <Text style={styles.notesTitle}>{t('notes')}</Text>
        <Text style={styles.notes}>{record.notes}</Text>
      </>}
      {update.isSuccess && !editOpen && <EmptyState>{t('orderUpdated')}</EmptyState>}
      {canEditOrder && <View style={styles.actions}>
        <Button ref={trigger} icon="clock" disabled={advance.isPending || order.isFetching || update.isPending}
          onPress={openStatusSheet}>{t('changeOrderStatus')}</Button>
        {'notes' in record && <Button kind="secondary" icon="settings" disabled={advance.isPending || update.isPending}
          onPress={openOrderEditor}>{t('editOrder')}</Button>}
      </View>}
    </Panel>}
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
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      wrap: { flexWrap: 'wrap' },
      paymentField: { flexGrow: 1, minWidth: 120 },
      thumbWrap: { gap: r.ms(6) },
      thumbImage: {
        width: r.ms(112),
        height: r.ms(112),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.blush,
      },
    });
    return {
      notesTitle: [theme.styles.Text, theme.styles.text.strong],
      notes: theme.styles.Text,
      paymentSummary: [theme.styles.row, theme.styles.g3, sheet.wrap],
      paymentField: [theme.styles.g1, sheet.paymentField],
      actions: [theme.styles.row, theme.styles.g2, sheet.wrap],
      thumbWrap: sheet.thumbWrap,
      thumbImage: sheet.thumbImage,
    };
  }, [theme, r]);
}
