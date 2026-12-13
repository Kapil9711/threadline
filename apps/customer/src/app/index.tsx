import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useCustomerAuth } from '../features/auth/store';

/**
 * Entry route redirecting signed-in customers to their orders or to login.
 */
export default function Index() {
  const ready = useCustomerAuth((s) => s.ready);
  const session = useCustomerAuth((s) => s.session);
  const pendingApproval = useCustomerAuth((s) => s.pendingApproval);
  const styles = useStyles();
  const { theme } = useTheme();

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (session) return <Redirect href="/(customer)" />;
  if (pendingApproval) return <Redirect href="/pending-approval" />;
  return <Redirect href="/login" />;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => StyleSheet.create({
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
    },
  }), [theme]);
}
