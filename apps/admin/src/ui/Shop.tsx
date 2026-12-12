import { Redirect, usePathname, useRouter } from 'expo-router';
import type { PropsWithChildren, Ref } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, type ViewStyle, View } from 'react-native';
import { type ComponentRef, useState } from 'react';
import type { Order, OrderStatus, Pagination } from '../api/types';
import { useSignOut } from '../features/auth/queries';
import { useSession } from '../features/auth/use-session';
import { formatDueDate } from '../features/guest/preview';
import { formattingLocales } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { Button } from './Controls';
import { KeyboardAwareScreen, Screen } from './Screen';
import { BrandMark } from './Brand';
import { Icon } from './Icon';
import { color, displayFont } from './theme';
import { useResponsive, useTheme } from 'react-native-fluid-styles';

export function ShopScreen({ children, title, compact, hasInputs = false }: PropsWithChildren<{ title: string; compact?: boolean; hasInputs?: boolean }>) {
  const { session } = useSession();
  const { t } = usePreferences();
  const router = useRouter();
  const pathname = usePathname();
  const signOut = useSignOut();
  if (!session) return <Redirect href="/sign-in" />;
  const admin = session.account.role === 'admin';
  const { theme } = useTheme();
  const responsive = useResponsive();
  const ui = StyleSheet.create({
    content: { width: '100%', maxWidth: responsive.maxContentWidth, alignSelf: 'center', gap: responsive.tokens.spacing.md },
    pageHeading: { backgroundColor: theme.colors.primary, borderRadius: responsive.tokens.radius.xl, minHeight: responsive.tokens.button.xl + responsive.tokens.spacing['2xl'], paddingHorizontal: responsive.tokens.padding.md, justifyContent: 'center' },
    pageTitle: { fontFamily: 'DM Serif Display', color: theme.colors.surface, fontSize: responsive.tokens.font['2xl'] },
  });
  const ScreenComponent = hasInputs ? KeyboardAwareScreen : Screen;
  return <ScreenComponent centered={false}><View style={[styles.content, ui.content]}>
    <View style={styles.masthead}>
      <BrandMark />
      <Button kind="quiet" icon="signOut" onPress={signOut}>{t('signOut')}</Button>
    </View>
    <View style={styles.navigation}>
      {admin && <Button kind="quiet" selected={pathname === '/dashboard'} onPress={() => router.navigate('/dashboard')}>{t('overview')}</Button>}
      {admin && <Button kind="quiet" selected={pathname.startsWith('/customers')} onPress={() => router.navigate('/customers')}>{t('customers')}</Button>}
      <Button kind="quiet" selected={pathname.startsWith('/orders')} onPress={() => router.navigate('/orders')}>{t('orders')}</Button>
      <Button kind="quiet" selected={pathname === '/settings'} onPress={() => router.push('/settings')}>{t('settings')}</Button>
    </View>
    <View style={[styles.pageHeading, ui.pageHeading]}><Text accessibilityRole="header" style={ui.pageTitle}>{title}</Text></View>
    <View style={compact && styles.compact}>
      <View style={styles.body}>{children}</View>
    </View>
  </View></ScreenComponent>;
}

export function AdminOnly({ children }: PropsWithChildren) {
  const { session } = useSession();
  if (!session) return <Redirect href="/sign-in" />;
  return session.account.role === 'admin' ? <>{children}</> : <Redirect href="/orders" />;
}

export function Panel({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const { theme } = useTheme();
  const r = useResponsive();
  return <View style={[styles.panel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border,
    borderRadius: r.tokens.card.radius, padding: r.tokens.card.padding, gap: r.tokens.spacing.sm }, style]}>{children}</View>;
}

export function Field({ label, error, ref, onFocus, onBlur, style, ...props }: TextInputProps & {
  label: string; error?: string; ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  const r = useResponsive();
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput {...props} ref={ref} placeholderTextColor={theme.colors.textMuted}
      accessibilityLabel={error ? label + '. ' + error : label}
      aria-invalid={!!error}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, { minHeight: r.tokens.input.md, borderRadius: r.tokens.radius.md, backgroundColor: theme.colors.surface,
        borderColor: error ? theme.colors.danger : focused ? theme.colors.primary : theme.colors.border, color: theme.colors.text,
        fontSize: r.tokens.font.md }, props.multiline && styles.multiline, style]} />
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

export function Paging({ data, busy, onPage }: { data: Pagination; busy?: boolean; onPage: (page: number) => void }) {
  const { t } = usePreferences();
  return <View style={styles.field}>
    <Text style={styles.meta}>{t('totalRecords', { count: data.totalItems })}
      {data.totalPages > 0 ? ' · ' + t('pages', { page: data.page, total: data.totalPages }) : ''}
    </Text>
    <View style={styles.row}>
      <Button kind="secondary" disabled={busy || data.page <= 1} onPress={() => onPage(data.page - 1)}>{t('previous')}</Button>
      <Button kind="secondary" disabled={busy || data.page >= data.totalPages} onPress={() => onPage(data.page + 1)}>{t('nextPage')}</Button>
    </View>
  </View>;
}

export const statusLabel = {
  received: 'orderReceived', in_progress: 'inProgress', ready: 'orderReady', collected: 'collected',
} as const satisfies Record<OrderStatus, string>;

export function OrderRow({ order, open }: { order: Order; open?: () => void }) {
  const { t, language } = usePreferences();
  const { theme } = useTheme();
  return <Panel>
    <View style={styles.order}>
      <View style={styles.iconTile}><Icon name="orders" /></View>
      <View style={styles.orderText}>
        <Text style={[styles.orderTitle, { color: theme.colors.text }]}>{'customerName' in order ? order.customerName : order.orderNumber}</Text>
        <Text style={styles.meta}>{'customerName' in order ? order.orderNumber + ' · ' : ''}{t('dueDate', { date: formatDueDate(order.fulfillmentDate, formattingLocales[language]) })}</Text>
      </View>
      <Text style={[styles.badge, order.overdue && styles.lateBadge]}>{t(statusLabel[order.status])}
        {order.overdue ? ' · ' + t('overdue') : ''}
      </Text>
    </View>
    {open && <View style={styles.row}><Button kind="secondary" onPress={open}>{t('viewOrder')}</Button></View>}
  </Panel>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 1180, alignSelf: 'center', gap: 16 },
  compact: { width: '100%', maxWidth: 660 },
  body: { gap: 14 },
  masthead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  navigation: { flexDirection: 'row', flexWrap: 'nowrap', gap: 2, padding: 4, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 15 },
  pageHeading: { backgroundColor: color.plum, borderRadius: 20, minHeight: 111, paddingHorizontal: 14, justifyContent: 'center' },
  pageTitle: { fontFamily: displayFont, color: color.surface, fontSize: 29 },
  order: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 11 },
  iconTile: { padding: 10, borderRadius: 11, backgroundColor: color.rose },
  orderText: { flexGrow: 1, flexShrink: 1, flexBasis: 136, gap: 4 },
  orderTitle: { fontSize: 17, fontWeight: '700', color: color.ink },
  badge: { color: color.plum, backgroundColor: color.rose, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, fontSize: 13, fontWeight: '600', maxWidth: '100%' },
  lateBadge: { color: color.danger, backgroundColor: color.dangerSurface },
  row: { gap: 8, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  field: { gap: 6 },
  panel: { backgroundColor: color.surface, borderColor: color.line, borderWidth: 1, borderRadius: 17, padding: 16, gap: 10 },
  label: { fontSize: 15, fontWeight: '600', color: color.ink },
  meta: { fontSize: 14, color: color.muted },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 10, color: color.ink, fontSize: 16 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  focused: { borderColor: color.plum, backgroundColor: color.paper },
  invalid: { borderColor: color.danger },
  error: { color: color.danger },
});
