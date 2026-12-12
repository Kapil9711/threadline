import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Text, View, type TextInput } from 'react-native';
import { useStore } from 'zustand';
import type { Customer } from '../../../api/types';
import { useSubmission } from '../../../api/use-submit';
import { useCustomers } from '../../../features/customers/queries';
import { useCreateOrder } from '../../../features/orders/queries';
import { orderCustomerSelection } from '../../../features/orders/store';
import { isCalendarDate } from '../../../features/orders/validation';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Paging, Panel, ShopScreen } from '../../../ui/Shop';
import { color } from '../../../ui/theme';

export default function NewOrderRoute() {
  return <AdminOnly><NewOrder /></AdminOnly>;
}

function NewOrder() {
  const router = useRouter();
  const { t } = usePreferences();
  const [customer, setCustomer] = useState<Customer>();
  const chosenCustomer = useStore(orderCustomerSelection, (state) => state.customer);
  useEffect(() => {
    if (!chosenCustomer) return;
    setCustomer(chosenCustomer);
    orderCustomerSelection.setState({ customer: undefined });
  }, [chosenCustomer]);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ page: 1, q: '' });
  const [fulfillmentDate, setFulfillmentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const date = useRef<ComponentRef<typeof TextInput>>(null);
  const picker = useRef<ComponentRef<typeof TextInput>>(null);
  const customers = useCustomers({ ...filters, pageSize: 5 });
  const mutation = useCreateOrder();
  const save = useSubmission(mutation.mutateAsync);
  const saved = mutation.data;

  function submit() {
    setSubmitted(true);
    if (!customer) picker.current?.focus();
    else if (!isCalendarDate(fulfillmentDate.trim())) date.current?.focus();
    else void save({ customerId: customer.id, fulfillmentDate: fulfillmentDate.trim(), notes: notes.trim() });
  }

  return <ShopScreen title={t('newOrder')} compact hasInputs>
    {saved ? <>
      <EmptyState>{t('orderSaved')}</EmptyState>
      <Button onPress={() => router.replace({ pathname: '/orders/[id]', params: { id: saved.id } })}>{t('viewOrder')}</Button>
    </> : <>
      <Panel>
        <Text style={{ color: color.ink, fontWeight: '600' }}>{t('customer')}: {customer?.name ?? t('chooseCustomer')}</Text>
        <Field ref={picker} label={t('searchCustomer')} value={search} onChangeText={setSearch} maxLength={120}
          error={submitted && !customer ? t('requiredField') :
            hasServerFieldError(mutation.error, 'customerId') ? t('requestInvalid') : undefined} editable={!mutation.isPending}
          onSubmitEditing={() => setFilters({ page: 1, q: search.trim() })} returnKeyType="search" />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button kind="secondary" disabled={mutation.isPending} onPress={() => setFilters({ page: 1, q: search.trim() })}>{t('search')}</Button>
          {!!filters.q && <Button kind="quiet" onPress={() => { setSearch(''); setFilters({ page: 1, q: '' }); }}>{t('clearSearch')}</Button>}
          <Button kind="quiet" disabled={mutation.isPending}
            onPress={() => router.push({ pathname: '/customers/new', params: { fromOrder: '1' } })}>{t('newCustomer')}</Button>
        </View>
        <ApiFeedback error={customers.error} retry={() => void customers.refetch()} />
        {!customers.data && customers.isPending && <LoadingRows count={3} />}
        {customers.data && <>
          {!customers.data.items.length && <EmptyState>{t(filters.q ? 'noResults' : 'noCustomers')}</EmptyState>}
          {customers.data.items.map((item) => <Button key={item.id} kind="secondary" selected={item.id === customer?.id}
            disabled={mutation.isPending} onPress={() => { setCustomer(item); mutation.reset(); }}>{item.name} · {item.phone}</Button>)}
          <Paging data={customers.data.pagination} busy={customers.isFetching || mutation.isPending}
            onPage={(page) => setFilters({ ...filters, page })} />
        </>}
      </Panel>
      <Panel>
        <Field ref={date} label={t('dueField')} value={fulfillmentDate} onChangeText={(value) => { setFulfillmentDate(value); mutation.reset(); }}
          error={(submitted && !isCalendarDate(fulfillmentDate.trim())) || hasServerFieldError(mutation.error, 'fulfillmentDate') ? t('invalidDate') : undefined}
          editable={!mutation.isPending} maxLength={10} />
        <Field label={t('notes')} value={notes} onChangeText={(value) => { setNotes(value); mutation.reset(); }} multiline maxLength={2000}
          error={hasServerFieldError(mutation.error, 'notes') ? t('requestInvalid') : undefined} editable={!mutation.isPending} />
        <ApiFeedback error={mutation.error} />
        <Button onPress={submit} disabled={mutation.isPending}>{t(mutation.isPending ? 'saving' : 'save')}</Button>
      </Panel>
    </>}
  </ShopScreen>;
}
