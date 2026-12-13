import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeProvider } from 'react-native-fluid-styles';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useCustomerAuth } from '../features/auth/store';
import { syncCustomerPushToken } from '../features/notifications/push';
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
    if (ready) hideNativeSplash();
  }, [ready, hideNativeSplash]);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    if (!token) return;
    void syncCustomerPushToken(token).catch(() => {
      // Push token registration is best-effort on simulator/offline
    });
  }, [token]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const orderId = response.notification.request.content.data?.orderId;
      if (typeof orderId === 'string' && orderId) {
        router.push(`/(customer)/orders/${orderId}`);
      }
    });
    return () => subscription.remove();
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
