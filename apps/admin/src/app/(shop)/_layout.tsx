import notifee, { EventType } from '@notifee/react-native';
import { Redirect, Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { usePermissions } from '../../features/access/queries';
import { useSession } from '../../features/auth/use-session';
import { syncOrderLocalNotifications } from '../../features/notifications/local-notifications';
import { useOrders } from '../../features/orders/queries';
import { ShopSidebar, WideShellContext } from '../../ui/ShopNavigation';

export default function ShopLayout() {
  const styles = useStyles();
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const wide = !r.isCompact && fontScale < 1.4;
  const { session, revision } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const { can } = usePermissions();
  const orders = useOrders({ page: 1, pageSize: 100, q: '' });

  useEffect(() => {
    if (!session || !can('orders', 'read') || !orders.data?.items) return;
    void syncOrderLocalNotifications(orders.data.items).catch(() => {
      // Best-effort on simulator or when permission is denied
    });
  }, [session, can, orders.data?.items]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const unsubscribePress = notifee.onForegroundEvent(({ type, detail }) => {
      if (type !== EventType.PRESS) return;
      const orderId = detail.notification?.data?.orderId;
      if (typeof orderId === 'string' && orderId) {
        router.push({ pathname: '/orders/[id]', params: { id: orderId } });
      }
    });

    void notifee.getInitialNotification().then((initial) => {
      const orderId = initial?.notification?.data?.orderId;
      if (typeof orderId === 'string' && orderId) {
        router.push({ pathname: '/orders/[id]', params: { id: orderId } });
      }
    });

    return () => {
      unsubscribePress();
    };
  }, [router]);

  if (!session) return <Redirect href={pathname === '/settings' ? '/preferences' : '/sign-in'} />;

  const stack = (
    <Stack
      key={revision}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: 260,
        contentStyle: styles.screen,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ gestureEnabled: false, animation: 'fade', animationDuration: 180 }} />
    </Stack>
  );

  return (
    <>
      <StatusBar style="light" />
      <WideShellContext.Provider value={wide}>
        {wide ? (
          <View style={styles.shell}>
            <ShopSidebar />
            <View style={styles.stage}>{stack}</View>
          </View>
        ) : (
          <View style={styles.stage}>{stack}</View>
        )}
      </WideShellContext.Provider>
    </>
  );
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    shell: { flex: 1, flexDirection: 'row', backgroundColor: theme.colors.background },
    stage: { flex: 1, minWidth: 0, overflow: 'hidden', backgroundColor: theme.colors.background },
    screen: { flex: 1, backgroundColor: theme.colors.background },
  }), [theme]);
}
