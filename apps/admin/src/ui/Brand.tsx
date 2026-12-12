import type { PropsWithChildren } from 'react';
import { Image, ImageBackground, StyleSheet, Text, View } from 'react-native';
import { usePreferences } from '../features/preferences/Provider';
import { color, displayFont } from './theme';
import { useResponsive, useTheme } from 'react-native-fluid-styles';

const mark = require('../../assets/branding/icon.png');

export function BrandMark() {
  const { t } = usePreferences();
  const { theme } = useTheme();
  const r = useResponsive();
  return <View style={styles.brand}>
    <Image source={mark} accessible={false} style={[styles.mark,{width:r.tokens.avatar.sm,height:r.tokens.avatar.sm,borderRadius:r.tokens.radius.md,backgroundColor:theme.colors.primary}]} />
    <Text style={[styles.wordmark,{color:theme.colors.primary,fontSize:r.tokens.font.xl}]}>{t('brand')}</Text>
  </View>;
}

export function BrandHeader({ title, children, subtitle }: PropsWithChildren<{ title: string; subtitle?: string }>) {
  const { theme } = useTheme();
  const r = useResponsive();
  const fluid=StyleSheet.create({
    hero:{backgroundColor:theme.colors.primary,borderRadius:r.tokens.radius.xl},
    content:{gap:r.tokens.spacing.sm,minHeight:r.tokens.button.xl+r.tokens.spacing['2xl'],paddingVertical:r.tokens.padding.md,paddingHorizontal:r.tokens.padding.md},
    title:{color:theme.colors.surface,fontSize:r.tokens.font['2xl']},
    subtitle:{color:theme.colors.surface,fontSize:r.tokens.font.sm,lineHeight:r.tokens.font.sm*1.4},
  });
  return <View style={[styles.hero,fluid.hero]}>
    <View style={[styles.content,fluid.content]}>
      <Text accessibilityRole="header" style={[styles.title,fluid.title]}>{title}</Text>
      {subtitle && <Text style={[styles.subtitle,fluid.subtitle]}>{subtitle}</Text>}
      {children}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 36, height: 36, borderRadius: 10, backgroundColor: color.plum },
  wordmark: { color: color.plum, fontFamily: displayFont, fontSize: 26, letterSpacing: -0.9 },
  hero: { backgroundColor: color.plum, borderRadius: 20, overflow: 'hidden' },
  content: { gap: 8, minHeight: 111, justifyContent: 'center', paddingVertical: 18, paddingHorizontal: 14 },
  title: { fontFamily: displayFont, color: color.surface, fontSize: 29, letterSpacing: -0.6 },
  subtitle: { color: '#FFFCFA', fontSize: 12, lineHeight: 18, maxWidth: 540 },
});
