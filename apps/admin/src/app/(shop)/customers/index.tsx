import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStore } from 'zustand';
import { useCustomers } from '../../../features/customers/queries';
import { customerFilters } from '../../../features/customers/store';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Icon } from '../../../ui/Icon';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Paging, Panel, ShopScreen } from '../../../ui/Shop';
import { color } from '../../../ui/theme';

export default function CustomersRoute() {
  return <AdminOnly><Customers /></AdminOnly>;
}

function Customers() {
  const router = useRouter();
  const { t } = usePreferences();
  const filter = useStore(customerFilters);
  const [searchText, setSearchText] = useState(filter.query);
  const result = useCustomers({ page: filter.page, pageSize: 20, q: filter.query });
  const page = result.data;

  function clear() {
    setSearchText('');
    filter.search('');
  }

  return <ShopScreen title={t('customers')} hasInputs>
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      <Button onPress={() => router.push('/customers/new')}>{t('newCustomer')}</Button>
      <Button kind="secondary" disabled={result.isFetching} onPress={() => void result.refetch()}>
        {t(result.isFetching && page ? 'refreshing' : 'refresh')}
      </Button>
    </View>
    <Panel>
      <Field label={t('searchCustomer')} value={searchText} onChangeText={setSearchText}
        returnKeyType="search" onSubmitEditing={() => filter.search(searchText)} maxLength={120} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button kind="secondary" onPress={() => filter.search(searchText)}>{t('search')}</Button>
        {filter.query !== '' && <Button kind="quiet" onPress={clear}>{t('clearSearch')}</Button>}
      </View>
    </Panel>
    <ApiFeedback error={result.error} retry={() => void result.refetch()} />
    {!page && result.isPending && <LoadingRows />}
    {page && <>
      {!page.items.length && <EmptyState>{t(filter.query ? 'noResults' : 'noCustomers')}</EmptyState>}
      {page.items.map((record) => <Panel key={record.id}>
        <View style={styles.customer}>
          <View style={styles.icon}><Icon name="customers" /></View>
          <View style={styles.details}>
            <Text style={styles.name}>{record.name}</Text>
            <Text style={styles.contact}>{record.phone}</Text>
            <Text style={styles.contact}>{record.address}</Text>
          </View>
        </View>
      </Panel>)}
      <Paging data={page.pagination} busy={result.isFetching} onPage={filter.turnPage} />
    </>}
  </ShopScreen>;
}

const styles = StyleSheet.create({
  customer: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: { padding: 10, borderRadius: 11, backgroundColor: color.rose },
  details: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontWeight: '700', fontSize: 17, color: color.ink },
  contact: { color: color.muted, lineHeight: 20 },
});
