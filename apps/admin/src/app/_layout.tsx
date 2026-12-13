import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import { ApiQueryProvider } from '../api/query-provider';
import { authStore } from '../features/auth/session';
import { PreferencesProvider, usePreferences } from '../features/preferences/Provider';
import { BottomSheetPortalProvider } from '../ui/BottomSheet';
import { BrandSplash } from '../ui/BrandSplash';
import { threadlineDark, threadlineLight } from '../ui/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen is unavailable on web
});

export default function RootLayout() {
  return (
    <ThemeProvider
      themes={[threadlineLight, threadlineDark]}
      initialTheme="tailorcare"
      colorScheme="light"
      defaultColorScheme="light"
    >
      <PreferencesProvider>
        <AppNavigation />
      </PreferencesProvider>
    </ThemeProvider>
  );
}

function AppNavigation() {
  const styles = useStyles();
  const { theme } = useTheme();
  const authReady = useStore(authStore, (state) => state.ready);
  const { ready: prefsReady } = usePreferences();
  const appReady = authReady && prefsReady;
  const nativeHidden = useRef(false);

  useEffect(() => {
    void authStore.getState().restoreSession();
  }, []);

  const hideNativeSplash = useCallback(() => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {
      // Ignore on web/unsupported platforms
    });
  }, []);

  useEffect(() => {
    if (appReady) hideNativeSplash();
  }, [appReady, hideNativeSplash]);

  return (
    <ApiQueryProvider>
      <BottomSheetPortalProvider>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        {appReady && (
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              animationDuration: 260,
              contentStyle: styles.screen,
            }}
          />
        )}
        <BrandSplash ready={appReady} onLayoutReady={hideNativeSplash} />
      </BottomSheetPortalProvider>
    </ApiQueryProvider>
  );
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { backgroundColor: theme.colors.background },
  }), [theme]);
}
