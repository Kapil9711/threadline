import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { Text } from 'react-native';
import { orderStatuses, type OrderStatus } from '../../../api/types';
import { useSession } from '../../../features/auth/use-session';
import { useAdvanceOrder, useOrder } from '../../../features/orders/queries';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { OrderRow, Panel, ShopScreen, statusLabel } from '../../../ui/Shop';
import { color } from '../../../ui/theme';

export default function OrderDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { t } = usePreferences();
  const order = useOrder(id);
  const advance = useAdvanceOrder(id);
  const busy = useRef(false);
  const record = order.data;
  const next = record ? orderStatuses[orderStatuses.indexOf(record.status) + 1] : undefined;

  async function update(status: OrderStatus) {
    if (busy.current) return;
    busy.current = true;
    try { await advance.mutateAsync(status); } catch { /* The feedback region displays request errors. */ }
    finally { busy.current = false; }
  }

  return <ShopScreen title={t('orderDetails')} compact>
    <Button kind="quiet" onPress={() => router.dismissTo('/orders')}>{t('back')}</Button>
    <ApiFeedback error={order.error} retry={() => void order.refetch()} />
    {!record && order.isPending && <LoadingRows count={2} />}
    {record && <>
      <OrderRow order={record} />
      {'notes' in record && !!record.notes && <Panel><Text style={{ color: color.ink }}>{t('notes')}</Text><Text>{record.notes}</Text></Panel>}
      <ApiFeedback error={advance.error} retry={() => void order.refetch()} />
      {advance.isSuccess && <EmptyState>{t('statusSaved')}</EmptyState>}
      {session?.account.role === 'admin' && next && <Button disabled={advance.isPending || order.isFetching}
        onPress={() => void update(next)}>{advance.isPending ? t('saving') : t('updateStatus', { status: t(statusLabel[next]) })}</Button>}
    </>}
  </ShopScreen>;
}
