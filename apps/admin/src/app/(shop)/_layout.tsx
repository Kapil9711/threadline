import { Redirect, Stack } from 'expo-router';
import { useSession } from '../../features/auth/use-session';
import { useTheme } from 'react-native-fluid-styles';

export default function ShopLayout() {
  const { session, revision } = useSession();
  const { theme } = useTheme();
  if (!session) return <Redirect href="/sign-in" />;
  return <Stack key={revision} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />;
}
