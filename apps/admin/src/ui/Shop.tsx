import { Redirect, usePathname } from 'expo-router';
import { type ComponentRef, type PropsWithChildren, type Ref, useContext, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle, useWindowDimensions } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import type { Order, OrderStatus, Pagination, PermissionAction } from '../api/types';
import { ClientPickerSheet } from '../features/access/ClientPickerSheet';
import { usePermissions } from '../features/access/queries';
import { useSession } from '../features/auth/use-session';
import { formatDueDate } from '../features/guest/preview';
import { routeRequiresClient } from '../features/navigation/shop-navigation';
import { formattingLocales } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { studioPhotos } from './Brand';
import { Button } from './Controls';
import { Icon } from './Icon';
import { Screen } from './Screen';
import { ShopPageBanner, ShopTopBar } from './ShopHeader';
import { ShopNavigation } from './ShopNavigation';
import { ShopPagerPage, ShopPagerPageContext } from './ShopPagerPage';

export function ShopScreen({ children, title, subtitle, compact, hasInputs, allowWithoutClient, renderBanner, refreshing, onRefresh, onEndReached, onBack, backDisabled }: PropsWithChildren<{
  title: string; subtitle?: string; compact?: boolean; hasInputs?: boolean; allowWithoutClient?: boolean;
  renderBanner?: () => React.ReactNode;
  refreshing?: boolean; onRefresh?: () => void; onEndReached?: () => void; onBack?: () => void; backDisabled?: boolean;
}>) {
  const styles = useStyles({ compact });
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const wide = !r.isCompact && fontScale < 1.4;
  const { session } = useSession();
  const { isAdmin, activeClient } = usePermissions();
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const pathname = usePathname();
  const { t } = usePreferences();
  const page = useContext(ShopPagerPageContext);
  if (!session) return <Redirect href="/sign-in" />;
  const route = page?.route ?? pathname;
  const needsClient = routeRequiresClient(route);
  const photo: keyof typeof studioPhotos = route.startsWith('/customers') ? 'customers' : route.startsWith('/orders') ? 'orders' : 'studio';
  const openClientPicker = () => setPickerOpen(true);
  const showBack = Boolean(onBack) && !wide;
  const header = (
    <ShopTopBar
      variant={showBack ? 'back' : 'main'}
      photo={photo}
      isAdmin={isAdmin}
      activeClient={activeClient}
      showClientPicker={isAdmin && !showBack}
      onOpenClientPicker={openClientPicker}
      pickerTriggerRef={pickerTrigger}
      onMenuPress={!showBack && !wide && !page?.wide ? page?.openDrawer : undefined}
      onBack={showBack ? onBack : undefined}
      backDisabled={backDisabled}
    />
  );
  const content = <>
    {renderBanner ? renderBanner() : <ShopPageBanner title={title} subtitle={subtitle} photo={photo} />}
    <View style={styles.content}>{isAdmin && needsClient && !activeClient && !allowWithoutClient
      ? <SelectClientPrompt onSelect={openClientPicker} />
      : children}</View>
    {isAdmin && <ClientPickerSheet open={pickerOpen} onClose={() => setPickerOpen(false)} returnFocusRef={pickerTrigger} />}
  </>;
  if (onBack && !wide) {
    return <Screen centered={false} edgeToEdge safeEdges={['left', 'right', 'bottom']} header={header} keyboardAvoiding={hasInputs} refreshing={refreshing} onRefresh={onRefresh} onEndReached={onEndReached}>
      {content}
    </Screen>;
  }
  return page
    ? <ShopPagerPage header={header} keyboardAvoiding={hasInputs} refreshing={refreshing} onRefresh={onRefresh} onEndReached={onEndReached}>{content}</ShopPagerPage>
    : <ShopNavigation role={session.account.role} header={header} keyboardAvoiding={hasInputs} refreshing={refreshing} onRefresh={onRefresh} onEndReached={onEndReached}>{content}</ShopNavigation>;
}

export function AdminOnly({ children }: PropsWithChildren) {
  const { session } = useSession();
  if (!session) return <Redirect href="/sign-in" />;
  return session.account.role === 'admin' ? <>{children}</> : <Redirect href="/orders" />;
}

export function PermissionGate({ featureKey, action, children }: PropsWithChildren<{ featureKey: string; action: PermissionAction }>) {
  const { session } = useSession();
  const { can } = usePermissions();
  if (!session) return <Redirect href="/sign-in" />;
  return can(featureKey, action) ? <>{children}</> : <Redirect href="/settings" />;
}

export function Panel({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const styles = usePanelStyles();
  return <View style={[styles.panel, style]}>{children}</View>;
}

/**
 * Polished prompt card shown to admins on client-scoped screens before a client is selected.
 */
export function SelectClientPrompt({ onSelect }: { onSelect: () => void }) {
  const styles = useSelectClientStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  return (
    <View style={styles.card}>
      <View aria-hidden style={styles.iconBadge}>
        <Icon name="store" size={26} tint={theme.colors.primary} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>{t('selectClient')}</Text>
      <Text style={styles.message}>{t('selectClientToContinue')}</Text>
      <Button icon="store" onPress={onSelect}>
        {t('selectClient')}
      </Button>
    </View>
  );
}

export function Field({ label, error, ref, onFocus, onBlur, style, secureTextEntry, ...props }: TextInputProps & {
  label: string; error?: string; ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const styles = useFieldStyles({ multiline: props.multiline, invalid: !!error, focused, hasToggle: Boolean(secureTextEntry) });
  const { theme } = useTheme();
  const { t } = usePreferences();
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>
      <TextInput {...props} ref={ref} placeholderTextColor={theme.colors.textMuted}
        secureTextEntry={Boolean(secureTextEntry) && !revealed}
        accessibilityLabel={error ? label + '. ' + error : label}
        aria-invalid={!!error}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[styles.input, style]} />
      {secureTextEntry && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(revealed ? 'hidePassword' : 'showPassword')}
          onPress={() => setRevealed((prev) => !prev)}
          style={styles.eyeButton}
        >
          <Icon name={revealed ? 'eyeOff' : 'eye'} size={18} tint={theme.colors.textMuted} />
        </Pressable>
      )}
    </View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

export function Paging({ data, busy, onPage }: { data: Pagination; busy?: boolean; onPage: (page: number) => void }) {
  const styles = usePagingStyles();
  const { t } = usePreferences();
  return <View style={styles.pagination}>
    <Text style={styles.total}>{t('totalRecords', { count: data.totalItems })}
      {data.totalPages > 0 ? ' · ' + t('pages', { page: data.page, total: data.totalPages }) : ''}
    </Text>
    <View style={styles.buttons}>
      <Button kind="quiet" disabled={busy || data.page <= 1} onPress={() => onPage(data.page - 1)}>{t('previous')}</Button>
      <Button kind="secondary" disabled={busy || data.page >= data.totalPages} onPress={() => onPage(data.page + 1)}>{t('nextPage')}</Button>
    </View>
  </View>;
}

export const statusLabel = {
  received: 'orderReceived', in_progress: 'inProgress', ready: 'orderReady', collected: 'collected', cancelled: 'cancelled',
} as const satisfies Record<OrderStatus, string>;

export function OrderStatusBadge({ status, overdue }: Pick<Order, 'status' | 'overdue'>) {
  const styles = useOrderStatusBadgeStyles({ overdue, status });
  const { t } = usePreferences();
  return <Text style={styles.badge}>{t(statusLabel[status])}{overdue ? ' · ' + t('overdue') : ''}</Text>;
}

export function OrderRow({ order, open, striped, table }: { order: Order; open?: () => void; striped?: boolean; table?: boolean }) {
  const styles = useOrderRowStyles({ striped, table });
  const { t, language } = usePreferences();
  const customer = 'customerName' in order ? order.customerName : undefined;
  const due = formatDueDate(order.fulfillmentDate, formattingLocales[language]);
  const badge = <OrderStatusBadge status={order.status} overdue={order.overdue} />;

  const content = table && customer ? <View style={styles.heading}>
    <Text style={styles.orderNumber}>{order.orderNumber}</Text>
    <Text style={styles.customer}>{customer}</Text>
    <Text style={styles.dueDate}>{due}</Text>
    <View style={styles.tableBadge}>{badge}</View>
  </View> : <>
    <View style={styles.heading}>
      <Text style={styles.titleWithBadge}>{customer ?? order.orderNumber}</Text>
      <View style={styles.badge}>{badge}</View>
    </View>
    <Text style={styles.meta}>{customer ? order.orderNumber + ' · ' : ''}{t('dueDate', { date: due })}</Text>
  </>;
  return open ? <Pressable accessibilityRole="button" onPress={open}
    style={styles.pressable}>{content}</Pressable>
    : <View style={styles.row}>{content}</View>;
}

export function OrderTableHeader() {
  const styles = useOrderTableHeaderStyles();
  const { t } = usePreferences();
  return <View style={styles.header}>
    {([['orderNumberLabel', 1], ['customer', 1.8], ['fulfillmentLabel', 1.5], ['orderStatus', 1.2]] as const).map(([key, flex]) =>
      <Text key={key} style={styles.column(flex)}>{t(key)}</Text>)}
  </View>;
}

function useOrderTableHeaderStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      header: { padding: r.ms(8), borderRadius: r.ms(10), backgroundColor: theme.colors.blush },
    });
    return {
      header: [theme.styles.row, theme.styles.g2, sheet.header],
      column: (flex: number) => ({ flex, color: theme.colors.primary, fontSize: r.fs(12), fontWeight: '600' as const }),
    };
  }, [theme, r]);
}

function useOrderRowStyles({ striped, table }: { striped: boolean | undefined; table: boolean | undefined }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      row: { borderRadius: r.ms(12), backgroundColor: striped ? theme.colors.background : theme.colors.surface,
        paddingHorizontal: r.ms(12), paddingVertical: r.ms(10), gap: r.ms(6), minHeight: r.mvs(table ? 56 : 64), justifyContent: 'center' },
      title: { color: theme.colors.primary, fontSize: r.fs(14), fontWeight: '600' as const },
      meta: { color: theme.colors.textMuted, fontSize: r.fs(12) },
      pressedRow: { backgroundColor: theme.colors.blush },
      orderNumber: { flex: 1 },
      customer: { flex: 1.8 },
      dueDate: { flex: 1.5 },
      tableBadge: { flex: 1.2 },
      titleWithBadge: { flex: 2 },
      badge: { flex: 1, alignItems: 'flex-end' },
    });
    return {
      heading: [theme.styles.row, theme.styles.alignItems.center, theme.styles.g2],
      orderNumber: [sheet.title, sheet.orderNumber],
      customer: [sheet.meta, sheet.customer],
      dueDate: [sheet.meta, sheet.dueDate],
      tableBadge: sheet.tableBadge,
      titleWithBadge: [sheet.title, sheet.titleWithBadge],
      badge: sheet.badge,
      meta: sheet.meta,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => [sheet.row, pressed && sheet.pressedRow],
      row: sheet.row,
    };
  }, [theme, r, striped, table]);
}

function useOrderStatusBadgeStyles({ overdue, status }: { overdue: boolean; status: OrderStatus }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const backgroundColor = overdue || status === 'cancelled' ? theme.colors.dangerSurface : status === 'in_progress' ? theme.colors.progressSurface
      : status === 'received' ? theme.colors.blush : theme.colors.readySurface;
    const sheet = StyleSheet.create({
      badge: {
        alignSelf: 'flex-start', color: overdue || status === 'cancelled' ? theme.colors.danger : theme.colors.text, backgroundColor,
        borderRadius: r.ms(999), overflow: 'hidden', paddingHorizontal: r.ms(10), paddingVertical: r.ms(4),
        fontSize: r.fs(11), fontWeight: '600',
      },
    });
    return sheet;
  }, [theme, r, overdue, status]);
}

function usePagingStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      buttons: { flexWrap: 'wrap' },
    });
    return {
      pagination: [theme.styles.p2, theme.styles.g1],
      total: [theme.styles.Text, theme.styles.text.muted, theme.styles.text.small],
      buttons: [theme.styles.row, theme.styles.g2, sheet.buttons],
    };
  }, [theme]);
}

function useFieldStyles({ multiline, invalid, focused, hasToggle }: {
  multiline?: boolean;
  invalid: boolean;
  focused: boolean;
  hasToggle?: boolean;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      label: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text, marginBottom: r.ms(2) },
      inputWrap: { position: 'relative', justifyContent: 'center' },
      input: {
        minHeight: r.mvs(multiline ? 96 : 48), borderRadius: r.ms(12), backgroundColor: theme.colors.background,
        borderWidth: 1, borderColor: invalid ? theme.colors.danger : focused ? theme.colors.primary : theme.colors.border,
        color: theme.colors.text, fontSize: r.fs(14), paddingHorizontal: r.ms(14), paddingRight: r.ms(hasToggle ? 46 : 14),
        paddingVertical: r.ms(multiline ? 12 : 10),
        textAlignVertical: multiline ? 'top' : 'center',
      },
      eyeButton: {
        position: 'absolute',
        right: r.ms(4),
        width: 40,
        height: 40,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
      },
    });
    return {
      field: theme.styles.g1,
      label: sheet.label,
      inputWrap: sheet.inputWrap,
      input: [theme.styles.TextInput, sheet.input],
      eyeButton: sheet.eyeButton,
      error: [theme.styles.Text, theme.styles.text.danger],
    };
  }, [theme, r, multiline, invalid, focused, hasToggle]);
}

function usePanelStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      panel: {
        backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1,
        borderRadius: r.ms(16), padding: r.ms(r.isCompact ? 12 : 16), gap: r.ms(10),
      },
    });
    return {
      panel: [theme.styles.Card, sheet.panel],
    };
  }, [theme, r]);
}

function useStyles({ compact }: { compact: boolean | undefined }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      content: {
        gap: r.ms(12),
        width: '100%',
        maxWidth: !r.isCompact ? (compact ? 760 : 1120) : undefined,
        alignSelf: 'center',
        paddingHorizontal: r.ms(r.isCompact ? 12 : 20),
        paddingTop: r.ms(12),
        paddingBottom: r.ms(22),
      },
    });
    return {
      content: sheet.content,
    };
  }, [theme, r, compact]);
}

function useSelectClientStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    card: {
      alignItems: 'center',
      paddingVertical: r.ms(28),
      paddingHorizontal: r.ms(20),
      borderRadius: r.ms(20),
      backgroundColor: theme.isDark ? theme.colors.surface : '#F8F2E7',
      borderWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(10),
    },
    iconBadge: {
      width: r.ms(54),
      height: r.ms(54),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
    },
    title: {
      fontSize: r.fs(17),
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    message: {
      fontSize: r.fs(13.5),
      lineHeight: r.ms(19),
      color: theme.colors.textMuted,
      textAlign: 'center',
      maxWidth: 320,
      marginBottom: r.ms(4),
    },
  }), [theme, r]);
}
