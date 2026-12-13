import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider, useTheme } from "react-native-fluid-styles";
import { useStore } from "zustand";
import { ApiQueryProvider } from "../api/query-provider";
import { authStore } from "../features/auth/session";
import { PreferencesProvider } from "../features/preferences/Provider";
import { LoadingRows } from "../ui/ApiState";
import { BottomSheetPortalProvider } from "../ui/BottomSheet";
import { Screen } from "../ui/Screen";
import { threadlineDark, threadlineLight } from "../ui/theme";

export default function RootLayout() {
  return (
    <ThemeProvider
      themes={[threadlineLight, threadlineDark]}
      initialTheme="threadline"
      defaultColorScheme="light"
    >
      <AppNavigation />
    </ThemeProvider>
  );
}

function AppNavigation() {
  const styles = useStyles();
  const { theme } = useTheme();
  const ready = useStore(authStore, (state) => state.ready);
  useEffect(() => { void authStore.getState().restoreSession(); }, []);
  return (
    <PreferencesProvider>
      <ApiQueryProvider>
        <BottomSheetPortalProvider>
          <StatusBar style={theme.isDark ? 'light' : 'dark'} />
          {ready ? (
            <Stack screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              animationDuration: 260,
              contentStyle: styles.screen,
            }} />
          ) : (
            <Screen><LoadingRows count={1} /></Screen>
          )}
        </BottomSheetPortalProvider>
      </ApiQueryProvider>
    </PreferencesProvider>
  );
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { backgroundColor: theme.colors.background },
  }), [theme]);
}
