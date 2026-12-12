import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { usePreferences } from '../features/preferences/Provider';
import { formattingLocales } from '../features/preferences/messages';
export function Screen({ children, centered = true, keyboardAvoiding = false }: PropsWithChildren<{
  centered?: boolean;
  keyboardAvoiding?: boolean;
}>) {
  const responsive = useResponsive();
  const { theme } = useTheme();
  const { language } = usePreferences();
  const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
    keyboard: { flex: 1 },
    scroll: { flexGrow: 1, padding: responsive.tokens.padding.md, paddingBottom: responsive.tokens.padding['2xl'] },
    centered: { justifyContent: 'center' },
    wide: { paddingHorizontal: responsive.tokens.padding.xl, paddingTop: responsive.tokens.padding.lg },
    title: { color: theme.colors.primary, fontSize: responsive.tokens.font['4xl'], fontFamily: 'DM Serif Display', letterSpacing: -1.4 },
    copy: { color: theme.colors.textMuted, fontSize: responsive.tokens.font.md, lineHeight: responsive.tokens.font.md * 1.5 },
  });
  return (
    <SafeAreaView style={styles.safe} accessibilityLanguage={formattingLocales[language]}>
      <KeyboardAvoidingView style={styles.keyboard} enabled={keyboardAvoiding}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? responsive.tokens.padding.xl : 0}>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={[styles.scroll, centered && styles.centered, responsive.width >= 760 && styles.wide]}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Heading({ children }: PropsWithChildren) {
  const { language } = usePreferences();
  const { theme } = useTheme();
  const responsive = useResponsive();
  return <Text accessibilityRole="header" accessibilityLanguage={formattingLocales[language]}
    style={{ color: theme.colors.primary, fontSize: responsive.tokens.font['4xl'], fontFamily: 'DM Serif Display', letterSpacing: -1.4 }}>{children}</Text>;
}

export function Copy({ children }: PropsWithChildren) {
  const { theme } = useTheme();
  const responsive = useResponsive();
  return <Text style={{ color: theme.colors.textMuted, fontSize: responsive.tokens.font.md, lineHeight: responsive.tokens.font.md * 1.5 }}>{children}</Text>;
}

export function KeyboardAwareScreen(props: PropsWithChildren<{ centered?: boolean }>) {
  return <Screen {...props} keyboardAvoiding />;
}
