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
      headerShown: false, animation: 'slide_from_right', animationDuration: 260, contentStyle: styles.screen,
    }}>
      <Stack.Screen name="(tabs)" options={{ gestureEnabled: false, animation: 'fade', animationDuration: 180 }} />
    </Stack>
  </>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { backgroundColor: theme.colors.background },
  }), [theme]);
}
