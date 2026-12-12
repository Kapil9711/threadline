import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Welcome } from '../features/onboarding/Welcome';
import { usePreferences } from '../features/preferences/Provider';
import { Screen } from '../ui/Screen';
import { color } from '../ui/theme';

export default function Index() {
  const { ready, welcomeComplete, t } = usePreferences();
  if (!ready) return (
    <Screen>
      <View accessible accessibilityLabel={t('loading')} accessibilityRole="progressbar" accessibilityState={{ busy: true }} style={styles.loading}>
        <View style={styles.artwork} />
        <View style={styles.title} />
        <View style={styles.copy} />
        <View style={styles.button} />
      </View>
    </Screen>
  );
  return welcomeComplete ? <Redirect href="/sign-in" /> : <Welcome />;
}

const styles = StyleSheet.create({
  loading: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 14 },
  artwork: { height: 230, borderRadius: 20, backgroundColor: color.rose },
  title: { height: 32, width: '70%', borderRadius: 8, backgroundColor: color.rose },
  copy: { height: 18, width: '92%', borderRadius: 6, backgroundColor: color.rose },
  button: { height: 48, borderRadius: 12, backgroundColor: color.rose },
});
