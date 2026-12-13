import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ThemeProvider } from 'react-native-fluid-styles';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useCustomerAuth } from '../features/auth/store';
import { syncCustomerPushToken } from '../features/notifications/push';
import { threadlineDark, threadlineLight } from '../ui/theme';

/**
 * Root layout configuring theme, TanStack Query, session restore, and Expo push notifications.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
      },
    },
  }));

  const router = useRouter();
  const restore = useCustomerAuth((s) => s.restore);
  const token = useCustomerAuth((s) => s.session?.token);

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
          themes={[threadlineLight, threadlineDark]}
          initialTheme="sunrise-tailors"
          colorScheme="light"
        >
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260 }} />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
