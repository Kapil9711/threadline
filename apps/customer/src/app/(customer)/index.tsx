import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CustomerOrderTab } from '../../api/types';
import { useCustomerAuth } from '../../features/auth/store';
import { OrderCard } from '../../features/orders/OrderCard';
import { useCustomerOrders } from '../../features/orders/queries';
import { Button } from '../../ui/Controls';
import { CustomerDrawer } from '../../ui/CustomerDrawer';
import { Icon } from '../../ui/Icon';
import { Screen } from '../../ui/Screen';
import { OrderListSkeleton } from '../../ui/Skeleton';

/**
 * Customer home screen with sticky Sunrise Tailors header and two order tabs:
 * Active Orders and Completed & Cancelled Orders.
 */
export default function CustomerOrdersScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { theme } = useTheme();
  const session = useCustomerAuth((s) => s.session);
  const signOut = useCustomerAuth((s) => s.signOut);
  const refreshProfile = useCustomerAuth((s) => s.refreshProfile);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const [tab, setTab] = useState<CustomerOrderTab>('active');
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const query = useCustomerOrders(tab, page);
  const orders = query.data?.items ?? [];
  const pagination = query.data?.pagination;

  function switchTab(next: CustomerOrderTab) {
    if (next === tab) return;
    setTab(next);
    setPage(1);
  }

  const header = (
    <View style={styles.stickyHeader}>
      <View style={styles.headerTop}>
        <View style={styles.brandRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={() => setDrawerOpen(true)}
            style={styles.menuButton}
          >
            <Icon name="menu" size={20} tint="#FFFCFA" />
          </Pressable>
          <Image
            source={require('../../../assets/branding/splash-mark.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.shopTitle}>{session?.shopName || 'Sunrise Tailors'}</Text>
            <Text style={styles.customerMeta}>
              {session?.customer.name} · {session?.customer.phone}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={() => void signOut()}
          style={styles.logoutButton}
        >
          <Icon name="logout" size={18} tint="#FFFCFA" />
        </Pressable>
      </View>

      <View style={styles.tabBar}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'active' }}
          onPress={() => switchTab('active')}
          style={styles.tabButton(tab === 'active')}
        >
          <Icon
            name="orders"
            size={16}
            tint={tab === 'active' ? theme.colors.primary : 'rgba(255, 253, 249, 0.85)'}
          />
          <Text style={styles.tabText(tab === 'active')}>Orders</Text>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'history' }}
          onPress={() => switchTab('history')}
          style={styles.tabButton(tab === 'history')}
        >
          <Icon
            name="store"
            size={16}
            tint={tab === 'history' ? theme.colors.primary : 'rgba(255, 253, 249, 0.85)'}
          />
          <Text style={styles.tabText(tab === 'history')}>Completed & Cancelled</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <Screen
      header={header}
      safeEdges={['bottom', 'left', 'right']}
      refreshing={query.isRefetching}
      onRefresh={() => {
        void refreshProfile();
        void query.refetch();
      }}
    >
      <View style={styles.content}>
        {query.isLoading ? (
          <OrderListSkeleton count={4} />
        ) : query.isError ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIconError}>
              <Icon name="alert" size={26} tint={theme.colors.danger} />
            </View>
            <Text style={styles.stateTitle}>Could not load orders</Text>
            <Text style={styles.stateBody}>
              {query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
            </Text>
            <Button icon="refresh" onPress={() => void query.refetch()}>
              Try Again
            </Button>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Icon name={tab === 'active' ? 'orders' : 'store'} size={28} tint={theme.colors.primary} />
            </View>
            <Text style={styles.stateTitle}>
              {tab === 'active' ? 'No active orders' : 'No completed or cancelled orders'}
            </Text>
            <Text style={styles.stateBody}>
              {tab === 'active'
                ? 'When Sunrise Tailors creates an order for you, its live stitching and pickup status will appear here.'
                : 'Your collected and cancelled orders will appear here for reference.'}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onPress={() => router.push(`/(customer)/orders/${order.id}`)}
              />
            ))}

            {pagination && pagination.totalPages > 1 && (
              <View style={styles.pager}>
                <Button
                  kind="secondary"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Text style={styles.pageText}>
                  Page {pagination.page} of {pagination.totalPages}
                </Text>
                <Button
                  kind="secondary"
                  disabled={page >= pagination.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </View>
            )}
          </View>
        )}
      </View>
      <CustomerDrawer
        open={drawerOpen}
        session={session}
        activeTab={tab}
        onSelectTab={switchTab}
        onSignOut={() => void signOut()}
        onClose={() => setDrawerOpen(false)}
      />
    </Screen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  const insets = useSafeAreaInsets();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      stickyHeader: {
        backgroundColor: theme.colors.brandBackdrop,
        paddingTop: insets.top + r.ms(10),
        paddingBottom: r.ms(14),
        paddingHorizontal: r.ms(r.isCompact ? 14 : 22),
        borderBottomLeftRadius: r.ms(22),
        borderBottomRightRadius: r.ms(22),
        gap: r.ms(14),
      },
      headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
      },
      brandRow: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      logo: {
        width: r.ms(38),
        height: r.ms(38),
        borderRadius: r.ms(10),
      },
      shopTitle: {
        fontSize: r.fs(18),
        fontWeight: '700',
        color: '#FFFCFA',
      },
      customerMeta: {
        fontSize: r.fs(12.5),
        color: theme.colors.accent,
      },
      logoutBase: {
        width: r.ms(40),
        height: r.ms(40),
        borderRadius: r.ms(12),
        backgroundColor: 'rgba(255, 252, 250, 0.14)',
        alignItems: 'center',
        justifyContent: 'center',
      },
      tabBar: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255, 252, 250, 0.12)',
        borderRadius: r.ms(14),
        padding: r.ms(4),
        gap: r.ms(6),
      },
      tabBase: {
        flex: 1,
        minHeight: r.ms(40),
        borderRadius: r.ms(11),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(6),
        paddingHorizontal: r.ms(8),
      },
      tabActive: {
        backgroundColor: '#FFFCFA',
      },
      tabTextBase: {
        fontSize: r.fs(12.5),
        fontWeight: '700',
        color: '#F0DEE8',
      },
      tabTextActive: {
        color: theme.colors.primary,
      },
      pressed: { opacity: 0.8 },
      content: {
        flex: 1,
        maxWidth: 720,
        width: '100%',
        alignSelf: 'center',
        gap: r.ms(12),
      },
      list: { gap: r.ms(12) },
      stateCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: r.ms(20),
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: r.ms(26),
        alignItems: 'center',
        gap: r.ms(10),
        marginTop: r.ms(16),
      },
      stateIcon: {
        width: r.ms(56),
        height: r.ms(56),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      stateIconError: {
        width: r.ms(56),
        height: r.ms(56),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.dangerSurface,
        alignItems: 'center',
        justifyContent: 'center',
      },
      stateTitle: {
        fontSize: r.fs(17),
        fontWeight: '700',
        color: theme.colors.text,
        textAlign: 'center',
      },
      stateBody: {
        fontSize: r.fs(13.5),
        lineHeight: r.ms(20),
        color: theme.colors.textMuted,
        textAlign: 'center',
      },
      pager: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: r.ms(6),
        gap: r.ms(10),
      },
      pageText: {
        fontSize: r.fs(13),
        fontWeight: '600',
        color: theme.colors.textMuted,
      },
    });

    return {
      stickyHeader: sheet.stickyHeader,
      headerTop: sheet.headerTop,
      brandRow: sheet.brandRow,
      logo: sheet.logo,
      shopTitle: sheet.shopTitle,
      customerMeta: sheet.customerMeta,
      logoutButton: ({ pressed }: PressableStateCallbackType) => [sheet.logoutBase, pressed && sheet.pressed],
      menuButton: ({ pressed }: PressableStateCallbackType) => [sheet.logoutBase, pressed && sheet.pressed],
      tabBar: sheet.tabBar,
      tabButton: (active: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.tabBase,
        active && sheet.tabActive,
        pressed && sheet.pressed,
      ],
      tabText: (active: boolean) => [sheet.tabTextBase, active && sheet.tabTextActive],
      content: sheet.content,
      list: sheet.list,
      stateCard: sheet.stateCard,
      stateIcon: sheet.stateIcon,
      stateIconError: sheet.stateIconError,
      stateTitle: sheet.stateTitle,
      stateBody: sheet.stateBody,
      pager: sheet.pager,
      pageText: sheet.pageText,
    };
  }, [theme, r, insets.top]);
}
