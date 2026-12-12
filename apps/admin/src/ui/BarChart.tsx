import { StyleSheet, Text, View } from 'react-native';
import { barWidth } from '../features/overview/chart';
import { Panel } from './Shop';
import { color, displayFont } from './theme';

type Bar = { label: string; value: number; tint?: string };

export function BarChart({ title, subtitle, bars, scale, format }: {
  title: string;
  subtitle?: string;
  bars: Bar[];
  scale: number;
  format: Intl.NumberFormat;
}) {
  return <Panel style={styles.panel}>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    {bars.map(({ label, value, tint }) => <View key={label} style={styles.series}>
      <View style={styles.legend}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{format.format(value)}</Text>
      </View>
      <View aria-hidden style={styles.track}>
        <View style={[styles.bar, { width: barWidth(value, scale), backgroundColor: tint ?? color.plum }]} />
      </View>
    </View>)}
  </Panel>;
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
  title: { color: color.plum, fontFamily: displayFont, fontSize: 22 },
  subtitle: { color: color.muted, fontSize: 14, lineHeight: 21 },
  series: { gap: 5 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  label: { color: color.ink, flexShrink: 1, fontSize: 14 },
  value: { color: color.ink, fontVariant: ['tabular-nums'], fontWeight: '700', fontSize: 14 },
  track: { backgroundColor: color.rose, borderRadius: 6, height: 8, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 6 },
});
