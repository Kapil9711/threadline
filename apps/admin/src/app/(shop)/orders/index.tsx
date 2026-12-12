import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useStore } from 'zustand';
import { orderStatuses } from '../../../api/types';
import { useSession } from '../../../features/auth/use-session';
import { useOrders } from '../../../features/orders/queries';
import { orderFilters } from '../../../features/orders/store';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { Field, OrderRow, Paging, Panel, ShopScreen, statusLabel } from '../../../ui/Shop';

export default function Orders() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = usePreferences();
  const filter = useStore(orderFilters);
  const [searchText, setSearchText] = useState(filter.query);
  const result = useOrders({ page: filter.page, pageSize: 20, q: filter.query, status: filter.status });
  const page = result.data;

  return <ShopScreen title={t('orders')} hasInputs>
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {session?.account.role === 'admin' && <Button onPress={() => router.push('/orders/new')}>{t('newOrder')}</Button>}
      <Button kind="secondary" disabled={result.isFetching} onPress={() => void result.refetch()}>
        {t(result.isFetching && page ? 'refreshing' : 'refresh')}
      </Button>
    </View>
    <Panel>
      <Field label={t('searchOrders')} value={searchText} onChangeText={setSearchText} maxLength={120}
        returnKeyType="search" onSubmitEditing={() => filter.search(searchText)} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button kind="secondary" onPress={() => filter.search(searchText)}>{t('search')}</Button>
        {!!filter.query && <Button kind="quiet" onPress={() => { setSearchText(''); filter.search(''); }}>{t('clearSearch')}</Button>}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button kind="secondary" selected={!filter.status} onPress={() => filter.filter(undefined)}>{t('allStatuses')}</Button>
        {orderStatuses.map((status) => <Button key={status} kind="secondary" selected={filter.status === status}
          onPress={() => filter.filter(status)}>{t(statusLabel[status])}</Button>)}
      </View>
    </Panel>
    <ApiFeedback error={result.error} retry={() => void result.refetch()} />
    {!page && result.isPending && <LoadingRows />}
    {page && <>
      {!page.items.length && <EmptyState>{t(filter.query || filter.status ? 'noResults' : 'noOrders')}</EmptyState>}
      {page.items.map((order) => <OrderRow key={order.id} order={order}
        open={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })} />)}
      <Paging data={page.pagination} busy={result.isFetching} onPage={filter.turnPage} />
    </>}
  </ShopScreen>;
}
