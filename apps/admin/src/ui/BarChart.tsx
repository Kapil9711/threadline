import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { barWidth } from '../features/overview/chart';
import { Panel } from './Shop';

type Bar = { label: string; value: number; tint?: string };

export function BarChart({ title, subtitle, bars, scale, format }: {
  title: string; subtitle?: string; bars: Bar[]; scale: number; format: Intl.NumberFormat;
}) {
  const styles = useStyles({ scale });
  return <Panel>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    {bars.map(({ label, value, tint }) => <View key={label} style={styles.bar}>
      <View style={styles.legend}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{format.format(value)}</Text>
      </View>
      <View aria-hidden style={styles.track}>
        <View style={styles.fill(value, tint)} />
      </View>
    </View>)}
  </Panel>;
}

function useStyles({ scale }: { scale: number }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      label: { flexShrink: 1 },
      track: { height: r.ms(8), backgroundColor: theme.colors.blush, borderRadius: r.ms(6), overflow: 'hidden' },
    });
    return {
      title: [theme.styles.H5, theme.styles.text.primary],
      subtitle: [theme.styles.Text, theme.styles.text.muted],
      bar: theme.styles.g1,
      legend: [theme.styles.row, theme.styles.justifyContent.spaceBetween, theme.styles.g2],
      label: [theme.styles.Text, sheet.label],
      value: [theme.styles.Text, theme.styles.text.strong],
      track: sheet.track,
      fill: (value: number, tint?: string) => ({ height: '100%', width: barWidth(value, scale), backgroundColor: tint ?? theme.colors.primary }),
    };
  }, [theme, r, scale]);
}
