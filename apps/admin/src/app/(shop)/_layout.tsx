import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSession } from '../../features/auth/use-session';

export default function ShopLayout() {
  const styles = useStyles();
  const { session, revision } = useSession();
  const pathname = usePathname();
  if (!session) return <Redirect href={pathname === '/settings' ? '/preferences' : '/sign-in'} />;
  return <>
    <StatusBar style="light" />
    <Stack key={revision} screenOptions={{
      headerShown: false, animation: 'fade', animationDuration: 180, contentStyle: styles.screen,
    }}>
      <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
      <Stack.Screen name="customers/new" options={{ animation: 'slide_from_right', animationDuration: 260 }} />
      <Stack.Screen name="orders/new" options={{ animation: 'slide_from_right', animationDuration: 260 }} />
      <Stack.Screen name="orders/[id]" options={{ animation: 'slide_from_right', animationDuration: 260 }} />
    </Stack>
  </>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { backgroundColor: theme.colors.background },
  }), [theme]);
}
