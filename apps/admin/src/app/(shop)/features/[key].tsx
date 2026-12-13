import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useFeatures, usePermissions } from '../../../features/access/queries';
import { formatFeatureLabel } from '../../../features/navigation/shop-navigation';
import { usePreferences } from '../../../features/preferences/Provider';
import { Icon } from '../../../ui/Icon';
import { Panel, ShopScreen } from '../../../ui/Shop';

/**
 * Dynamic screen for custom RBAC features added by an admin, gated by feature `read` permission.
 */
export default function CustomFeatureScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const featureKey = typeof key === 'string' ? key : '';
  const { can } = usePermissions();
  const { t } = usePreferences();
  const features = useFeatures();

  if (!featureKey || !can(featureKey, 'read')) {
    return <Redirect href="/settings" />;
  }

  const matched = features.data?.find((item) => item.key === featureKey);
  const title = matched?.name ?? formatFeatureLabel(featureKey);

  return (
    <ShopScreen
      title={title}
      subtitle={t('featuresHelp')}
      allowWithoutClient
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/dashboard'))}
    >
      <Panel style={styles.card}>
        <View aria-hidden style={styles.iconBadge}>
          <Icon name="overview" size={24} tint={theme.colors.primary} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{featureKey}</Text>
      </Panel>
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    card: {
      alignItems: 'center',
      paddingVertical: r.ms(28),
      paddingHorizontal: r.ms(20),
      gap: r.ms(10),
    },
    iconBadge: {
      width: r.ms(52),
      height: r.ms(52),
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
    },
    title: {
      fontSize: r.fs(18),
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: r.fs(12.5),
      fontWeight: '600',
      color: theme.colors.textMuted,
      textAlign: 'center',
    },
  }), [theme, r]);
}
