import { useRouter } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { formatDueDate } from '../../features/guest/preview';
import { groupDueDates } from '../../features/overview/chart';
import { useOverview } from '../../features/overview/queries';
import { formattingLocales } from '../../features/preferences/messages';
import { usePreferences } from '../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows } from '../../ui/ApiState';
import { BarChart } from '../../ui/BarChart';
import { Button } from '../../ui/Controls';
import { AdminOnly, OrderRow, Panel, ShopScreen } from '../../ui/Shop';
import { color, displayFont } from '../../ui/theme';

const metrics = [
  ['openOrders', 'openOrders'], ['dueThisWeek', 'dueThisWeek'], ['totalCustomers', 'customers'],
] as const;

export default function DashboardRoute() {
  return <AdminOnly><Dashboard /></AdminOnly>;
}

function Dashboard() {
  const router = useRouter();
  const { t, language } = usePreferences();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const query = useOverview();
  const data = query.data;
  const locale = formattingLocales[language];
  const format = new Intl.NumberFormat(locale);
  const schedule = data ? groupDueDates(data.upcomingOrders) : [];

  return <ShopScreen title={t('overview')}>
    <View style={styles.row}>
      <Button onPress={() => router.push('/orders/new')}>{t('newOrder')}</Button>
      <Button kind="secondary" onPress={() => router.push('/customers/new')}>{t('newCustomer')}</Button>
    </View>
    <ApiFeedback error={query.error} retry={query.isFetching ? undefined : () => void query.refetch()} />
    {!data && query.isPending && <>
      <View style={styles.row} accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} accessibilityState={{ busy: true }}>
        {metrics.map(([field]) => <View key={field} aria-hidden style={[styles.metric, styles.placeholder]} />)}
      </View>
      <View aria-hidden style={styles.stack}><LoadingRows count={3} /></View>
    </>}
    {data && <>
      <View style={styles.row}>
        {metrics.map(([field, label]) => <Panel key={field} style={styles.metric}>
          <Text style={styles.number}>{format.format(data[field])}</Text>
          <Text style={styles.label}>{t(label)}</Text>
        </Panel>)}
      </View>
      <View style={[styles.stack, wide && styles.columns]}>
        <View style={styles.column}>
          {schedule.length > 0 ? <BarChart title={t('weeklyActivity')} subtitle={t('weeklyActivityHelp')} scale={Math.max(1, ...schedule.map(({ count }) => count))} format={format}
            bars={schedule.slice(0, 7).map(({ date, count }) => ({ label: formatDueDate(date, locale), value: count }))} />
            : <Panel><Text style={styles.label}>{t('weeklyActivity')}</Text><Text style={styles.emptyCopy}>{t('noUpcoming')}</Text></Panel>}
        </View>
      </View>
      <View style={styles.ordersHeading}>
        <Text accessibilityRole="header" style={styles.section}>{t('upcomingOrders')}</Text>
        <Button kind="quiet" disabled={query.isFetching} onPress={() => void query.refetch()}>{t(query.isFetching ? 'refreshing' : 'refresh')}</Button>
      </View>
      {data.upcomingOrders.length === 0 ? <EmptyState>{t('noUpcoming')}</EmptyState> : data.upcomingOrders.slice(0, 3).map((order) => <OrderRow key={order.id} order={order}
        open={() => router.push({ pathname: '/orders/[id]', params: { id: order.id } })} />)}
    </>}
  </ShopScreen>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'nowrap', gap: 8 },
  metric: { flex: 1, minWidth: 0, minHeight: 82, padding: 10, justifyContent: 'center' },
  placeholder: { backgroundColor: color.rose, borderRadius: 16 },
  number: { fontSize: 30, lineHeight: 40, color: color.plum, fontFamily: displayFont, fontVariant: ['tabular-nums'] },
  label: { color: color.muted, fontSize: 11, fontWeight: '600' },
  emptyCopy: { color: color.muted, fontSize: 14 },
  stack: { gap: 12 },
  columns: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0 },
  ordersHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { fontSize: 20, fontFamily: displayFont, color: color.plum },
});
