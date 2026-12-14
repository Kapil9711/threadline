import notifee, { EventType } from '@notifee/react-native';
import { getMessaging, onMessage } from '@react-native-firebase/messaging';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { ThemeProvider } from 'react-native-fluid-styles';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useCustomerAuth } from '../features/auth/store';
import { displayOrderNotification, requestNotificationPermission, syncCustomerPushToken } from '../features/notifications/push';
import { BrandSplash } from '../ui/BrandSplash';
import { sunriseDark, sunriseLight } from '../ui/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen is unavailable on web
});

/**
 * Root layout configuring theme, TanStack Query, session restore, and Expo push notifications.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        networkMode: 'always',
      },
      mutations: {
        networkMode: 'always',
      },
    },
  }));

  const router = useRouter();
  const ready = useCustomerAuth((s) => s.ready);
  const restore = useCustomerAuth((s) => s.restore);
  const token = useCustomerAuth((s) => s.session?.token);
  const nativeHidden = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {
      // Ignore on web/unsupported platforms
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    void requestNotificationPermission().catch(() => {
      console.warn('Could not request notification permission.');
    });
  }, [ready]);

  useEffect(() => {
    if (ready) hideNativeSplash();
  }, [ready, hideNativeSplash]);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let unsubscribeRefresh: (() => void) | undefined;
    void syncCustomerPushToken(token)
      .then((unsub) => {
        if (active) unsubscribeRefresh = unsub;
        else unsub();
      })
      .catch((error: unknown) => {
        console.warn(error instanceof Error && error.message.startsWith('Push registration failed at ')
          ? error.message : 'Could not register customer push notifications.');
      });
    return () => {
      active = false;
      unsubscribeRefresh?.();
    };
  }, [token]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const unsubscribeMessage = onMessage(getMessaging(), (remoteMessage) => {
      void displayOrderNotification(remoteMessage);
    });

    const unsubscribePress = notifee.onForegroundEvent(({ type, detail }) => {
      if (type !== EventType.PRESS) return;
      const orderId = detail.notification?.data?.orderId;
      if (typeof orderId === 'string' && orderId) {
        router.push(`/(customer)/orders/${orderId}`);
      }
    });

    void notifee.getInitialNotification().then((initial) => {
      const orderId = initial?.notification?.data?.orderId;
      if (typeof orderId === 'string' && orderId) {
        router.push(`/(customer)/orders/${orderId}`);
      }
    });

    return () => {
      unsubscribeMessage();
      unsubscribePress();
    };
  }, [router]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider
          themes={[sunriseLight, sunriseDark]}
          initialTheme="sunrise-tailors"
          colorScheme="light"
        >
          <View style={styles.root}>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260 }} />
            <BrandSplash ready={ready} onLayoutReady={hideNativeSplash} />
          </View>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
