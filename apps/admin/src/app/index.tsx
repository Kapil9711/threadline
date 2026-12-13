import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSession } from '../features/auth/use-session';
import { landingRoute } from '../features/navigation/shop-navigation';
import { Welcome } from '../features/onboarding/Welcome';
import { usePreferences } from '../features/preferences/Provider';
import { Screen } from '../ui/Screen';

export default function Index() {
  const styles = useStyles();
  const { session } = useSession();
  const { ready, welcomeComplete, t } = usePreferences();
  if (session) return <Redirect href={landingRoute(session.account)} />;
  if (!ready) return <Screen centered={false}>
    <View accessible accessibilityLabel={t('loading')} accessibilityRole="progressbar" accessibilityState={{ busy: true }}
      style={styles.layout}>
      <View aria-hidden style={styles.artwork} />
      <View aria-hidden style={styles.content}>
        <View style={styles.heading} />
        <View style={styles.description} />
        <View style={styles.button} />
      </View>
    </View>
  </Screen>;
  return welcomeComplete ? <Redirect href="/sign-in" /> : <Welcome />;
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      placeholder: { backgroundColor: theme.colors.blush, borderRadius: r.ms(18) },
      layout: { flexDirection: r.isCompact ? 'column' : 'row' },
      artwork: { height: r.mvs(340), flex: r.isCompact ? undefined : 1 },
      content: { flex: 1 },
      heading: { width: '70%', height: r.ms(42) },
      description: { width: '90%', height: r.ms(24) },
      button: { height: r.mvs(48) },
    });
    return {
      layout: [theme.styles.g3, sheet.layout],
      artwork: [sheet.placeholder, sheet.artwork],
      content: [theme.styles.g3, sheet.content],
      heading: [sheet.placeholder, sheet.heading],
      description: [sheet.placeholder, sheet.description],
      button: [sheet.placeholder, sheet.button],
    };
  }, [theme, r]);
}
