import { useRouter } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { formatDueDate, guestCustomers, guestOrders } from '../features/guest/preview';
import { formattingLocales } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { Button, PreferenceError } from '../ui/Controls';
import { BrandHeader, BrandMark } from '../ui/Brand';
import { BarChart } from '../ui/BarChart';
import { Screen } from '../ui/Screen';
import { useResponsive,useTheme } from 'react-native-fluid-styles';
import { color } from '../ui/theme';

export default function GuestOverview() {
  const router = useRouter();
  const responsive=useResponsive();
  const {theme}=useTheme();
  const { t, language } = usePreferences();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 760 && fontScale < 1.4;

  return (
    <Screen centered={false}>
      <View style={[styles.content,{maxWidth:responsive.maxContentWidth,gap:responsive.tokens.spacing.md}]}>
        <View style={styles.top}>
          <BrandMark />
          <Button kind="quiet" onPress={() => router.push('/settings')}>{t('settings')}</Button>
        </View>
        <BrandHeader title={t('overview')} subtitle={t('guestPreview')} />
        <BarChart title={t('sampleOrderStatus')} scale={guestOrders.length} format={new Intl.NumberFormat(formattingLocales[language])}
          bars={(['orderReceived', 'inProgress', 'orderReady', 'collected'] as const).map((status) => ({
            label: t(status), value: guestOrders.filter((order) => order.status === status).length,
          }))} />
        <PreferenceError />
        <View style={[styles.columns, wide && styles.wide]}>
          <View style={[styles.card,{backgroundColor:theme.colors.surface,borderColor:theme.colors.border,padding:responsive.tokens.card.padding,borderRadius:responsive.tokens.card.radius,gap:responsive.tokens.spacing.sm}]}>
            <Text accessibilityRole="header" style={[styles.label,{color:theme.colors.text,fontSize:responsive.tokens.font.md}]}>{t('sampleOrders')}</Text>
            {guestOrders.map((order) => (
              <View key={order.id} style={styles.row}>
                <Text style={[styles.label,{color:theme.colors.text,fontSize:responsive.tokens.font.md}]}>{guestCustomers.find((customer) => customer.id === order.customerId)?.name}</Text>
                <Text style={[styles.detail,{color:theme.colors.textMuted,fontSize:responsive.tokens.font.sm}]}>{order.id} · {t('dueDate', { date: formatDueDate(order.dueDate, formattingLocales[language]) })}</Text>
                <Text style={[styles.status,{backgroundColor:theme.colors.accent,color:theme.colors.primary,paddingHorizontal:responsive.tokens.padding.sm,paddingVertical:responsive.tokens.padding.xs,borderRadius:responsive.tokens.radius.sm}]}>{t(order.status)}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.card,{backgroundColor:theme.colors.surface,borderColor:theme.colors.border,padding:responsive.tokens.card.padding,borderRadius:responsive.tokens.card.radius,gap:responsive.tokens.spacing.sm}]}>
            <Text accessibilityRole="header" style={[styles.label,{color:theme.colors.text,fontSize:responsive.tokens.font.md}]}>{t('sampleCustomers')}</Text>
            {guestCustomers.map((customer) => (
              <View key={customer.id} style={styles.row}><Text style={[styles.detail,{color:theme.colors.textMuted,fontSize:responsive.tokens.font.sm}]}>{customer.name}</Text></View>
            ))}
          </View>
        </View>
        <View style={styles.top}>
          <Button kind="secondary" onPress={() => router.replace('/sign-in')}>{t('exitGuest')}</Button>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 960, alignSelf: 'center', gap: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  columns: { gap: 14 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  card: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, gap: 10 },
  label: { color: color.ink, fontWeight: '600', fontSize: 16 },
  row: { paddingVertical: 8, gap: 5, borderTopWidth: 1, borderColor: color.line },
  detail: { color: color.muted, fontSize: 14 },
  status: { alignSelf: 'flex-start', backgroundColor: color.rose, color: color.plum, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
});
