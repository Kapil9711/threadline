import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useClients } from '../../../features/access/queries';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Paging, Panel, ShopScreen } from '../../../ui/Shop';

export default function ClientsRoute() {
  return <AdminOnly><ClientsScreen /></AdminOnly>;
}

function ClientsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ page: 1, q: '' });
  const clients = useClients({ ...filters, pageSize: 10 });

  return <ShopScreen title={t('clients')} subtitle={t('clientsHelp')} compact hasInputs
    onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')}>
    <View style={styles.actions}>
      <Button icon="add" onPress={() => router.push('/clients/new')}>{t('newClient')}</Button>
      <Button kind="secondary" icon="settings" onPress={() => router.push('/roles')}>{t('roles')}</Button>
      <Button kind="secondary" icon="overview" onPress={() => router.push('/features')}>{t('features')}</Button>
    </View>
    <Field label={t('search')} placeholder={t('searchClients')} value={search} onChangeText={setSearch} maxLength={120}
      returnKeyType="search" onSubmitEditing={() => setFilters({ page: 1, q: search.trim() })} />
    <ApiFeedback error={clients.error} retry={() => void clients.refetch()} />
    {clients.isPending && !clients.data && <LoadingRows count={3} />}
    {clients.data && <>
      {!clients.data.items.length && <EmptyState>{t(filters.q ? 'noResults' : 'noClients')}</EmptyState>}
      {clients.data.items.map((item) => (
        <Panel key={item.id}>
          <Text style={styles.title}>{item.name} · {item.labelName}</Text>
          <Text style={styles.meta}>{item.mobileNumber} · {item.email}</Text>
          <Text style={styles.meta}>{t('selectRole')}: {item.roleName}</Text>
        </Panel>
      ))}
      <Paging data={clients.data.pagination} busy={clients.isFetching} onPage={(page) => setFilters({ ...filters, page })} />
    </>}
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      actions: { flexWrap: 'wrap' },
    });
    return {
      actions: [theme.styles.row, theme.styles.g2, sheet.actions],
      title: [theme.styles.Text, theme.styles.text.strong],
      meta: [theme.styles.Text, theme.styles.text.muted],
    };
  }, [theme]);
}
