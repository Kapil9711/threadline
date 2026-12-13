import { useMemo, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Overview } from '../../api/types';
import { Icon, type IconName } from '../../ui/Icon';
import { ShopPageBanner } from '../../ui/ShopHeader';
import { displayFont } from '../../ui/theme';
import { taskTabStore } from '../orders/store';
import { usePreferences } from '../preferences/Provider';
import {
  availableSearchModes,
  buildOverviewMetrics,
  type OverviewMetricItem,
  type OverviewMetricTone,
  type SearchMode,
} from './overview-model';

const dashboardPhoto = require('../../../assets/studio/dashboard-fabrics.png');

type HeroProps = {
  title: string;
  subtitle?: string;
  canCustomers: boolean;
  canOrders: boolean;
  onSearch: (mode: SearchMode, query: string) => void;
};

/**
 * Scrollable Overview banner with floating quick-search bar sitting beneath the sticky ShopTopBar.
 */
export function OverviewHero({
  title,
  subtitle,
  canCustomers,
  canOrders,
  onSearch,
}: HeroProps) {
  const { t } = usePreferences();
  const { theme } = useTheme();
  const modes = availableSearchModes(canCustomers, canOrders);
  const [mode, setMode] = useState<SearchMode>(modes[0] ?? 'customer');
  const [query, setQuery] = useState('');
  const activeMode = modes.includes(mode) ? mode : (modes[0] ?? 'customer');
  const hasSearch = modes.length > 0;
  const styles = useHeroStyles(hasSearch);

  function submitSearch() {
    onSearch(activeMode, query);
  }

  function cycleMode() {
    if (modes.length < 2) return;
    setMode(activeMode === 'customer' ? 'order' : 'customer');
  }

  return (
    <ShopPageBanner
      title={title}
      subtitle={subtitle}
      artwork={dashboardPhoto}
      bottomSlot={hasSearch ? (
        <View style={styles.searchPill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('searchMode')}
            disabled={modes.length < 2}
            onPress={cycleMode}
            style={styles.modeChip}
          >
            <Text style={styles.modeChipText}>
              {activeMode === 'customer' ? t('customer') : t('orderNumberLabel')}
            </Text>
            {modes.length > 1 && <Icon name="chevronDown" tint={theme.colors.primary} size={13} />}
          </Pressable>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('quickSearchPlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel={t('quickSearchPlaceholder')}
            returnKeyType="search"
            maxLength={120}
            onSubmitEditing={submitSearch}
            style={styles.searchInput}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('search')}
            onPress={submitSearch}
            style={styles.searchButton}
          >
            <Icon name="search" tint={theme.colors.white} size={16} />
          </Pressable>
        </View>
      ) : undefined}
    />
  );
}

type BentoProps = {
  data: Overview;
  format: Intl.NumberFormat;
  isAdmin: boolean;
  canCreateOrder: boolean;
  canCreateCustomer: boolean;
  canReadCustomers: boolean;
  canReadOrders: boolean;
  onNavigate: (
    route: '/orders' | '/orders/new' | '/customers' | '/customers/new' | '/tasks' | '/clients' | '/roles' | '/features' | '/settings',
  ) => void;
  onAddCustomer?: () => void;
};

/**
 * Modular Bento Grid for the Overview screen, adapting to light/dark themes and permissions.
 */
export function OverviewBento({
  data,
  format,
  isAdmin,
  canCreateOrder,
  canCreateCustomer,
  canReadCustomers,
  canReadOrders,
  onNavigate,
  onAddCustomer,
}: BentoProps) {
  const { t } = usePreferences();
  const { theme } = useTheme();
  const styles = useBentoStyles();
  const metrics = buildOverviewMetrics(data);
  const metricIcons: Record<OverviewMetricItem['key'], IconName> = {
    openOrders: 'orders',
    dueThisWeek: 'calendar',
    overdueOrders: 'clock',
  };

  return (
    <View style={styles.grid}>
      {/* Row 1: 3-Column KPI Bento */}
      <View style={styles.row3}>
        {metrics.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            disabled={!canReadOrders}
            onPress={() => {
              if (item.key === 'dueThisWeek') {
                taskTabStore.getState().setTab('week');
                onNavigate('/tasks');
              } else if (item.key === 'overdueOrders') {
                taskTabStore.getState().setTab('overdue');
                onNavigate('/tasks');
              } else {
                onNavigate('/orders');
              }
            }}
            style={styles.kpiCard(item.tone)}
          >
            <View style={styles.cardHeader}>
              <View style={styles.iconBadge(item.tone)}>
                <Icon name={metricIcons[item.key]} tint={styles.iconTint(item.tone)} size={16} />
              </View>
              {canReadOrders && <Icon name="chevronRight" tint={theme.colors.textMuted} size={14} />}
            </View>
            <Text style={styles.kpiLabel}>{t(item.key)}</Text>
            <Text style={styles.kpiValue}>{format.format(item.value)}</Text>
            <Text style={styles.kpiUnit}>{t(item.unitKey)}</Text>
            {item.progress !== undefined && (
              <View aria-hidden style={styles.progressTrack}>
                <View style={styles.progressFill(item.progress)} />
              </View>
            )}
          </Pressable>
        ))}
      </View>

      {/* Row 2: 2-Column Status Bento */}
      <View style={styles.row2}>
        <Pressable
          accessibilityRole="button"
          disabled={!canReadCustomers}
          onPress={() => onNavigate('/customers')}
          style={styles.halfCard('ready')}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconBadge('ready')}>
              <Icon name="customers" tint={styles.iconTint('ready')} size={17} />
            </View>
            {canReadCustomers && <Icon name="chevronRight" tint={theme.colors.textMuted} size={15} />}
          </View>
          <Text style={styles.halfTitle}>{t('customers')}</Text>
          <View style={styles.inlineMetric}>
            <Text style={styles.halfValue}>{format.format(data.totalCustomers)}</Text>
            <Text style={styles.halfUnit}>{t('registeredUnit')}</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={!canReadOrders}
          onPress={() => {
            taskTabStore.getState().setTab('week');
            onNavigate('/tasks');
          }}
          style={styles.halfCard('neutral')}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconBadge('accent')}>
              <Icon name="calendar" tint={styles.iconTint('accent')} size={17} />
            </View>
            {canReadOrders && <Icon name="chevronRight" tint={theme.colors.textMuted} size={15} />}
          </View>
          <Text style={styles.halfTitle}>{t('activeWorkload')}</Text>
          <Text style={styles.workloadSummary}>
            {format.format(data.dueThisWeek)} {t('dueThisWeek').toLowerCase()}
          </Text>
        </Pressable>
      </View>

      {/* Row 3: Featured Plum Banner */}
      {(canCreateOrder || canReadOrders) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => onNavigate(canCreateOrder ? '/orders/new' : '/orders')}
          style={styles.featuredBanner}
        >
          <View style={styles.featuredLeft}>
            <View style={styles.featuredIconWrap}>
              <Icon name={canCreateOrder ? 'add' : 'orders'} tint={theme.colors.white} size={20} />
            </View>
            <View style={styles.featuredCopy}>
              <Text style={styles.featuredTitle}>
                {t(canCreateOrder ? 'newOrderAction' : 'upcomingOrders')}
              </Text>
              <Text style={styles.featuredSubtitle}>
                {t(canCreateOrder ? 'createOrderSubtitle' : 'viewAllOrdersSubtitle')}
              </Text>
            </View>
          </View>
          <View style={styles.featuredArrow}>
            <Icon name="arrowRight" tint={theme.colors.white} size={18} />
          </View>
        </Pressable>
      )}

      {/* Row 4: 2-Column Action Cards */}
      <View style={styles.row2}>
        <Pressable
          accessibilityRole="button"
          disabled={!canCreateCustomer && !canReadCustomers}
          onPress={() => {
            if (canCreateCustomer && onAddCustomer) onAddCustomer();
            else onNavigate(canCreateCustomer ? '/customers/new' : '/customers');
          }}
          style={styles.halfCard('progress')}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconBadge('progress')}>
              <Icon name="add" tint={styles.iconTint('progress')} size={17} />
            </View>
            <Icon name="chevronRight" tint={theme.colors.textMuted} size={15} />
          </View>
          <Text style={styles.halfTitle}>{t(canCreateCustomer ? 'newCustomer' : 'customers')}</Text>
          <Text style={styles.halfSubtitle}>{t('addCustomerSubtitle')}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={!canReadOrders}
          onPress={() => onNavigate('/orders')}
          style={styles.halfCard('accent')}
        >
          <View style={styles.cardHeader}>
            <View style={styles.iconBadge('accent')}>
              <Icon name="orders" tint={styles.iconTint('accent')} size={17} />
            </View>
            {canReadOrders && <Icon name="chevronRight" tint={theme.colors.textMuted} size={15} />}
          </View>
          <Text style={styles.halfTitle}>{t('orders')}</Text>
          <Text style={styles.halfSubtitle}>{t('viewAllOrdersSubtitle')}</Text>
        </Pressable>
      </View>

      {/* Row 5: Admin-Specific Access Management Cards (visible to both admin and customer) */}
      <AdminAccessSection isAdmin={isAdmin} onNavigate={onNavigate} />

      {/* Row 6: 3-Column Quick Navigation Tiles */}
      <View style={styles.row3}>
        {canReadOrders && (
          <Pressable accessibilityRole="button" onPress={() => onNavigate('/orders')} style={styles.quickTile}>
            <View style={styles.quickIcon}>
              <Icon name="orders" tint={theme.colors.primary} size={18} />
            </View>
            <Text style={styles.quickLabel}>{t('orders')}</Text>
          </Pressable>
        )}
        {canReadCustomers && (
          <Pressable accessibilityRole="button" onPress={() => onNavigate('/customers')} style={styles.quickTile}>
            <View style={styles.quickIcon}>
              <Icon name="customers" tint={theme.colors.primary} size={18} />
            </View>
            <Text style={styles.quickLabel}>{t('customers')}</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => onNavigate('/settings')}
          style={styles.quickTile}
        >
          <View style={styles.quickIcon}>
            <Icon name="settings" tint={theme.colors.primary} size={18} />
          </View>
          <Text style={styles.quickLabel}>{t('settings')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Admin-only access management cards (Roles, Features, Clients), visible on Overview
 * even before an admin selects a client and clearly badged when viewed by non-admins.
 */
export function AdminAccessSection({
  isAdmin,
  onNavigate,
}: {
  isAdmin: boolean;
  onNavigate: (route: '/roles' | '/features' | '/clients') => void;
}) {
  const { t } = usePreferences();
  const { theme } = useTheme();
  const styles = useBentoStyles();
  const [adminNoticeOpen, setAdminNoticeOpen] = useState(false);

  const adminCards = [
    { key: 'roles' as const, route: '/roles' as const, icon: 'settings' as const, subtitleKey: 'manageRolesSubtitle' as const },
    { key: 'features' as const, route: '/features' as const, icon: 'overview' as const, subtitleKey: 'manageFeaturesSubtitle' as const },
    { key: 'clients' as const, route: '/clients' as const, icon: 'store' as const, subtitleKey: 'manageClientsSubtitle' as const },
  ];

  function handleAdminCardPress(route: '/roles' | '/features' | '/clients') {
    if (isAdmin) {
      setAdminNoticeOpen(false);
      onNavigate(route);
      return;
    }
    setAdminNoticeOpen(true);
  }

  return (
    <View style={styles.adminSection}>
      <View style={styles.adminHeader}>
        <Text accessibilityRole="header" style={styles.adminSectionTitle}>{t('accessManagement')}</Text>
        <View style={styles.adminBadge}>
          <Icon name="lock" tint={theme.colors.primary} size={11} />
          <Text style={styles.adminBadgeText}>{t('adminOnly')}</Text>
        </View>
      </View>
      <View style={styles.row3}>
        {adminCards.map((card) => (
          <Pressable
            key={card.key}
            accessibilityRole="button"
            accessibilityHint={!isAdmin ? t('adminOnlyNotice') : undefined}
            onPress={() => handleAdminCardPress(card.route)}
            style={styles.adminCard(isAdmin)}
          >
            <View style={styles.cardHeader}>
              <View style={styles.iconBadge('accent')}>
                <Icon name={card.icon} tint={styles.iconTint('accent')} size={16} />
              </View>
              <Icon name={isAdmin ? 'chevronRight' : 'lock'} tint={theme.colors.textMuted} size={13} />
            </View>
            <Text numberOfLines={1} style={styles.adminCardTitle}>{t(card.key)}</Text>
            <Text numberOfLines={2} style={styles.adminCardSubtitle}>{t(card.subtitleKey)}</Text>
          </Pressable>
        ))}
      </View>
      {adminNoticeOpen && !isAdmin && (
        <View accessibilityRole="alert" style={styles.adminNotice}>
          <Icon name="lock" tint={theme.colors.primary} size={14} />
          <Text style={styles.adminNoticeText}>{t('adminOnlyNotice')}</Text>
        </View>
      )}
    </View>
  );
}

function useHeroStyles(hasSearch: boolean) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      wrapper: { marginBottom: hasSearch ? r.ms(6) : 0 },
      heroCard: {
        borderRadius: r.ms(22),
        overflow: 'hidden',
        paddingHorizontal: r.ms(r.isCompact ? 16 : 24),
        paddingTop: r.ms(16),
        paddingBottom: r.ms(hasSearch ? 38 : 24),
        backgroundColor: theme.colors.primary,
      },
      heroBackground: StyleSheet.absoluteFill,
      goldCurve: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -1,
        height: r.ms(24),
      },
      heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        flexWrap: 'wrap',
      },
      heroTitles: { flex: 1, minWidth: 140, gap: r.ms(2) },
      heroTitle: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(r.isCompact ? 24 : 30),
        lineHeight: r.ms(r.isCompact ? 30 : 36),
        color: theme.colors.white,
      },
      heroSubtitle: {
        color: theme.colors.accent,
        fontSize: r.fs(12),
        fontWeight: '500',
      },
      clientPillBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        minHeight: 40,
        maxWidth: r.isCompact ? 185 : 250,
        paddingVertical: r.ms(7),
        paddingHorizontal: r.ms(12),
        borderRadius: r.ms(999),
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.24)',
      },
      clientPillText: {
        color: theme.colors.white,
        fontSize: r.fs(12),
        fontWeight: '600',
        flexShrink: 1,
      },
      searchPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        paddingVertical: r.ms(5),
        paddingLeft: r.ms(6),
        paddingRight: r.ms(6),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: '#2D202C',
        shadowOpacity: theme.isDark ? 0.28 : 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      },
      modeChipBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        minHeight: 36,
        paddingVertical: r.ms(7),
        paddingHorizontal: r.ms(12),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
      },
      modeChipText: {
        color: theme.colors.primary,
        fontSize: r.fs(12),
        fontWeight: '700',
      },
      searchInput: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.text,
        fontSize: r.fs(13),
        paddingVertical: r.ms(6),
      },
      searchButtonBase: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.82 },
    });

    return {
      wrapper: sheet.wrapper,
      heroCard: sheet.heroCard,
      heroBackground: sheet.heroBackground,
      goldCurve: sheet.goldCurve,
      heroTopRow: sheet.heroTopRow,
      heroTitles: sheet.heroTitles,
      heroTitle: sheet.heroTitle,
      heroSubtitle: sheet.heroSubtitle,
      clientPill: ({ pressed }: PressableStateCallbackType) => [sheet.clientPillBase, pressed && sheet.pressed],
      clientPillText: sheet.clientPillText,
      searchPill: sheet.searchPill,
      modeChip: ({ pressed }: PressableStateCallbackType) => [sheet.modeChipBase, pressed && sheet.pressed],
      modeChipText: sheet.modeChipText,
      searchInput: sheet.searchInput,
      searchButton: ({ pressed }: PressableStateCallbackType) => [sheet.searchButtonBase, pressed && sheet.pressed],
    };
  }, [theme, r, hasSearch]);
}

function useBentoStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  const { fontScale } = useWindowDimensions();
  const stackThree = r.width < 360 || fontScale >= 1.3;
  const stackTwo = r.width < 330 || fontScale >= 1.35;
  return useMemo(() => {
    const inkOnLightPastel = '#2D202C';
    const mutedOnLightPastel = '#5D4E5B';

    const toneBg: Record<OverviewMetricTone | 'progress' | 'neutral', string> = {
      ready: theme.isDark ? theme.colors.surface : theme.colors.readySurface,
      accent: theme.isDark ? theme.colors.surface : theme.colors.blush,
      danger: theme.isDark ? theme.colors.surface : theme.colors.dangerSurface,
      progress: theme.isDark ? theme.colors.surface : theme.colors.progressSurface,
      neutral: theme.colors.surface,
    };

    const badgeBg: Record<OverviewMetricTone | 'progress', string> = {
      ready: theme.isDark ? 'rgba(220, 235, 223, 0.16)' : '#C8E0CD',
      accent: theme.isDark ? 'rgba(219, 196, 213, 0.18)' : theme.colors.lavender,
      danger: theme.isDark ? 'rgba(248, 232, 238, 0.16)' : '#F2D3DE',
      progress: theme.isDark ? 'rgba(244, 229, 201, 0.16)' : '#EAD4AB',
    };

    const iconTintColor: Record<OverviewMetricTone | 'progress', string> = {
      ready: theme.isDark ? '#9FD6AE' : '#2B5B3A',
      accent: theme.isDark ? theme.colors.lavender : '#49253F',
      danger: theme.isDark ? '#F5A3B8' : theme.colors.danger,
      progress: theme.isDark ? '#F0CB88' : '#6B4A14',
    };

    const sheet = StyleSheet.create({
      grid: { gap: r.ms(12) },
      row3: { flexDirection: stackThree ? 'column' : 'row', gap: r.ms(10) },
      row2: { flexDirection: stackTwo ? 'column' : 'row', gap: r.ms(10) },
      cardBase: {
        flex: 1,
        minWidth: 0,
        borderRadius: r.ms(16),
        padding: r.ms(r.isCompact ? 12 : 14),
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      kpiCardExtra: {
        minHeight: r.mvs(114),
        justifyContent: 'space-between',
        gap: r.ms(4),
      },
      halfCardExtra: {
        minHeight: r.mvs(96),
        justifyContent: 'space-between',
        gap: r.ms(5),
      },
      cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      iconBadgeBase: {
        width: r.ms(30),
        height: r.ms(30),
        borderRadius: r.ms(10),
        alignItems: 'center',
        justifyContent: 'center',
      },
      kpiLabel: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.isDark ? theme.colors.text : inkOnLightPastel,
      },
      kpiValue: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(r.isCompact ? 22 : 26),
        lineHeight: r.ms(r.isCompact ? 28 : 32),
        color: theme.isDark ? theme.colors.text : inkOnLightPastel,
      },
      kpiUnit: {
        fontSize: r.fs(10),
        fontWeight: '600',
        color: theme.isDark ? theme.colors.textMuted : mutedOnLightPastel,
      },
      progressTrack: {
        height: r.ms(4),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.background : 'rgba(73, 37, 63, 0.14)',
        overflow: 'hidden',
        marginTop: r.ms(2),
      },
      halfTitle: {
        fontSize: r.fs(13),
        fontWeight: '700',
        color: theme.isDark ? theme.colors.text : inkOnLightPastel,
      },
      inlineMetric: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: r.ms(5),
      },
      halfValue: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(22),
        color: theme.isDark ? theme.colors.text : inkOnLightPastel,
      },
      halfUnit: {
        fontSize: r.fs(11),
        fontWeight: '600',
        color: theme.isDark ? theme.colors.textMuted : mutedOnLightPastel,
      },
      workloadSummary: {
        fontSize: r.fs(15),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      halfSubtitle: {
        fontSize: r.fs(11),
        fontWeight: '600',
        color: theme.isDark ? theme.colors.textMuted : mutedOnLightPastel,
      },
      featuredBannerBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: r.ms(18),
        paddingVertical: r.ms(14),
        paddingHorizontal: r.ms(16),
        backgroundColor: theme.colors.brandBackdrop,
        shadowColor: theme.colors.brandBackdrop,
        shadowOpacity: theme.isDark ? 0.35 : 0.18,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      },
      featuredLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
        flex: 1,
        minWidth: 0,
      },
      featuredIconWrap: {
        width: r.ms(38),
        height: r.ms(38),
        borderRadius: r.ms(12),
        backgroundColor: 'rgba(255, 255, 255, 0.16)',
        alignItems: 'center',
        justifyContent: 'center',
      },
      featuredCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      featuredTitle: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(17),
        color: theme.colors.white,
      },
      featuredSubtitle: {
        fontSize: r.fs(12),
        color: theme.colors.accent,
      },
      featuredArrow: {
        width: r.ms(36),
        height: r.ms(36),
        borderRadius: r.ms(999),
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.32)',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
      },
      quickTileBase: {
        flex: 1,
        minWidth: 0,
        borderRadius: r.ms(16),
        paddingVertical: r.ms(14),
        paddingHorizontal: r.ms(8),
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(7),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      quickIcon: {
        width: r.ms(36),
        height: r.ms(36),
        borderRadius: r.ms(11),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      quickLabel: {
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.text,
        textAlign: 'center',
      },
      adminSection: { gap: r.ms(8), marginTop: r.ms(2) },
      adminHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(8),
      },
      adminSectionTitle: {
        fontSize: r.fs(13),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      adminBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingVertical: r.ms(3),
        paddingHorizontal: r.ms(8),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      adminBadgeText: {
        fontSize: r.fs(10),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      adminCardLocked: {
        opacity: 0.78,
        borderStyle: 'dashed',
      },
      adminCardTitle: {
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.text,
      },
      adminCardSubtitle: {
        fontSize: r.fs(10),
        fontWeight: '500',
        color: theme.colors.textMuted,
      },
      adminNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        paddingVertical: r.ms(8),
        paddingHorizontal: r.ms(12),
        borderRadius: r.ms(12),
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      adminNoticeText: {
        flex: 1,
        fontSize: r.fs(11),
        fontWeight: '600',
        color: theme.colors.text,
      },
      pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
    });

    return {
      grid: sheet.grid,
      row3: sheet.row3,
      row2: sheet.row2,
      kpiCard: (tone: OverviewMetricTone) => ({ pressed }: PressableStateCallbackType) => [
        sheet.cardBase,
        sheet.kpiCardExtra,
        { backgroundColor: toneBg[tone] },
        pressed && sheet.pressed,
      ],
      halfCard: (tone: OverviewMetricTone | 'progress' | 'neutral') => ({ pressed }: PressableStateCallbackType) => [
        sheet.cardBase,
        sheet.halfCardExtra,
        { backgroundColor: toneBg[tone] },
        pressed && sheet.pressed,
      ],
      cardHeader: sheet.cardHeader,
      iconBadge: (tone: OverviewMetricTone | 'progress') => [sheet.iconBadgeBase, { backgroundColor: badgeBg[tone] }],
      iconTint: (tone: OverviewMetricTone | 'progress') => iconTintColor[tone],
      kpiLabel: sheet.kpiLabel,
      kpiValue: sheet.kpiValue,
      kpiUnit: sheet.kpiUnit,
      progressTrack: sheet.progressTrack,
      progressFill: (progress: number) => ({
        width: `${Math.round(progress * 100)}%` as `${number}%`,
        height: '100%' as const,
        backgroundColor: theme.colors.primary,
      }),
      halfTitle: sheet.halfTitle,
      inlineMetric: sheet.inlineMetric,
      halfValue: sheet.halfValue,
      halfUnit: sheet.halfUnit,
      workloadSummary: sheet.workloadSummary,
      halfSubtitle: sheet.halfSubtitle,
      featuredBanner: ({ pressed }: PressableStateCallbackType) => [sheet.featuredBannerBase, pressed && sheet.pressed],
      featuredLeft: sheet.featuredLeft,
      featuredIconWrap: sheet.featuredIconWrap,
      featuredCopy: sheet.featuredCopy,
      featuredTitle: sheet.featuredTitle,
      featuredSubtitle: sheet.featuredSubtitle,
      featuredArrow: sheet.featuredArrow,
      quickTile: ({ pressed }: PressableStateCallbackType) => [sheet.quickTileBase, pressed && sheet.pressed],
      quickIcon: sheet.quickIcon,
      quickLabel: sheet.quickLabel,
      adminSection: sheet.adminSection,
      adminHeader: sheet.adminHeader,
      adminSectionTitle: sheet.adminSectionTitle,
      adminBadge: sheet.adminBadge,
      adminBadgeText: sheet.adminBadgeText,
      adminCard: (unlocked: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.cardBase,
        sheet.halfCardExtra,
        { backgroundColor: theme.colors.surface },
        !unlocked && sheet.adminCardLocked,
        pressed && sheet.pressed,
      ],
      adminCardTitle: sheet.adminCardTitle,
      adminCardSubtitle: sheet.adminCardSubtitle,
      adminNotice: sheet.adminNotice,
      adminNoticeText: sheet.adminNoticeText,
    };
  }, [theme, r, stackThree, stackTwo]);
}
