import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PreferencesProvider } from '../features/preferences/Provider';
import { ApiQueryProvider } from '../api/query-provider';
import { threadlineDark, threadlineLight } from '../ui/theme';
import { useTheme } from 'react-native-fluid-styles';
import { ThemeProvider } from 'react-native-fluid-styles';

export default function RootLayout() {
  return (
    <ThemeProvider themes={[threadlineLight, threadlineDark]} initialTheme="threadline" colorScheme="light">
      <AppNavigation />
    </ThemeProvider>
  );
}

function AppNavigation() {
  const { theme } = useTheme();
  return (
    <PreferencesProvider>
      <ApiQueryProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />
      </ApiQueryProvider>
    </PreferencesProvider>
  );
}
