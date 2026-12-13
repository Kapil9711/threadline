import { Redirect } from 'expo-router';
import { useSession } from '../features/auth/use-session';
import { SettingsScreen } from '../features/preferences/SettingsScreen';

export default function PublicPreferences() {
  const { session } = useSession();
  return session ? <Redirect href="/settings" /> : <SettingsScreen />;
}
