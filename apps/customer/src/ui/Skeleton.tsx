import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';

/**
 * Layout-matched loading skeleton list for customer order cards.
 */
export function OrderListSkeleton({ count = 4 }: { count?: number }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel="Loading orders" style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} aria-hidden style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.badgeLine} />
            <View style={styles.pillLine} />
          </View>
          <View style={styles.titleLine} />
          <View style={styles.metaLine} />
        </View>
      ))}
    </View>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    list: { gap: r.ms(12) },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: r.ms(18),
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: r.ms(16),
      gap: r.ms(10),
    },
    topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    badgeLine: {
      width: '36%',
      height: r.ms(16),
      borderRadius: r.ms(8),
      backgroundColor: theme.colors.blush,
    },
    pillLine: {
      width: '24%',
      height: r.ms(22),
      borderRadius: r.ms(999),
      backgroundColor: theme.colors.border,
    },
    titleLine: {
      width: '68%',
      height: r.ms(14),
      borderRadius: r.ms(7),
      backgroundColor: theme.colors.border,
    },
    metaLine: {
      width: '48%',
      height: r.ms(12),
      borderRadius: r.ms(6),
      backgroundColor: theme.colors.blush,
    },
  }), [theme, r]);
}
