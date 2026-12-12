import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { useSubmission } from '../../../api/use-submit';
import { useCreateCustomer } from '../../../features/customers/queries';
import { validateCustomer } from '../../../features/customers/validation';
import { orderCustomerSelection } from '../../../features/orders/store';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Panel, ShopScreen } from '../../../ui/Shop';

export default function AddCustomerRoute() {
  return <AdminOnly><AddCustomer /></AdminOnly>;
}

function AddCustomer() {
  const router = useRouter();
  const { fromOrder } = useLocalSearchParams<{ fromOrder?: string }>();
  const { t } = usePreferences();
  const [draft, setDraft] = useState({ name: '', phone: '', address: '' });
  const [submitted, setSubmitted] = useState(false);
  const name = useRef<ComponentRef<typeof TextInput>>(null);
  const phone = useRef<ComponentRef<typeof TextInput>>(null);
  const address = useRef<ComponentRef<typeof TextInput>>(null);
  const mutation = useCreateCustomer();
  const save = useSubmission(mutation.mutateAsync);
  const { value, errors } = validateCustomer(draft);

  function submit() {
    setSubmitted(true);
    if (errors.name) name.current?.focus();
    else if (errors.phone) phone.current?.focus();
    else if (errors.address) address.current?.focus();
    else void save(value);
  }

  return <ShopScreen title={t('newCustomer')} compact hasInputs>
    {mutation.isSuccess ? <>
      <EmptyState>{t('customerSaved')}</EmptyState>
      <Button onPress={() => {
        if (fromOrder === '1') {
          orderCustomerSelection.setState({ customer: mutation.data });
          router.dismissTo('/orders/new');
        } else router.dismissTo('/customers');
      }}>{t('done')}</Button>
    </> : <Panel>
      <Field ref={name} label={t('customerName')} error={submitted && errors.name ? t('requiredField') :
        hasServerFieldError(mutation.error, 'name') ? t('requestInvalid') : undefined}
        value={draft.name} onChangeText={(text) => { setDraft({ ...draft, name: text }); mutation.reset(); }} maxLength={120} editable={!mutation.isPending} />
      <Field ref={phone} label={t('phoneNumber')} error={(submitted && errors.phone) || hasServerFieldError(mutation.error, 'phone') ? t('invalidPhone') : undefined}
        value={draft.phone} onChangeText={(text) => { setDraft({ ...draft, phone: text }); mutation.reset(); }} maxLength={32} keyboardType="phone-pad" editable={!mutation.isPending} />
      <Field ref={address} label={t('address')} error={submitted && errors.address ? t('requiredField') :
        hasServerFieldError(mutation.error, 'address') ? t('requestInvalid') : undefined}
        value={draft.address} onChangeText={(text) => { setDraft({ ...draft, address: text }); mutation.reset(); }} multiline maxLength={500} editable={!mutation.isPending} />
      <ApiFeedback error={mutation.error} />
      <Button onPress={submit} disabled={mutation.isPending}>{t(mutation.isPending ? 'saving' : 'save')}</Button>
    </Panel>}
  </ShopScreen>;
}
