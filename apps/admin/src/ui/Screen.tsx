import type { PropsWithChildren, ReactNode } from 'react';
import { useMemo } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { usePreferences } from '../features/preferences/Provider';
import { formattingLocales } from '../features/preferences/messages';
import { displayFont } from './theme';

type ScreenProps = PropsWithChildren<{
  centered?: boolean;
  keyboardAvoiding?: boolean;
  keyboardOffset?: number;
  edgeToEdge?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  safeEdges?: readonly Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  onEndReached?: () => void;
}>;

export function Screen({ children, centered = true, keyboardAvoiding = false, keyboardOffset = 0, edgeToEdge, header, footer, safeEdges, refreshing = false, onRefresh, onEndReached }: ScreenProps) {
  const styles = useStyles({ centered, edgeToEdge });
  const { language } = usePreferences();
  const content = <>
    {header}
    <ScrollView refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      scrollEventThrottle={16}
      onScroll={onEndReached ? ({ nativeEvent }) => {
        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 96) {
          onEndReached();
        }
      } : undefined}
      contentContainerStyle={styles.scrollContent}>
      {children}
    </ScrollView>
    {footer}
  </>;
  return <SafeAreaView edges={safeEdges} style={styles.safeArea} accessibilityLanguage={formattingLocales[language]}>
    {keyboardAvoiding
      ? <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={keyboardOffset}>{content}</KeyboardAvoidingView>
      : <View style={styles.body}>{content}</View>}
  </SafeAreaView>;
}

export function Heading({ children }: PropsWithChildren) {
  const { language } = usePreferences();
  const styles = useHeadingStyles({ language });
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export function Copy({ children }: PropsWithChildren) {
  const styles = useCopyStyles();
  return <Text style={styles.copy}>{children}</Text>;
}

export function KeyboardAwareScreen(props: Omit<ScreenProps, 'keyboardAvoiding'>) {
  return <Screen {...props} keyboardAvoiding />;
}

function useCopyStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    return {
      copy: [theme.styles.Text, theme.styles.text.muted],
    };
  }, [theme]);
}

function useHeadingStyles({ language }: { language: 'en' | 'hi' }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    heading: { color: theme.colors.primary, fontFamily: language === 'hi' ? undefined : displayFont,
      fontWeight: '700', fontSize: r.fs(36), lineHeight: r.ms(45) },
  }), [theme, r, language]);
}

function useStyles({ centered, edgeToEdge }: { centered: boolean; edgeToEdge: boolean | undefined }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      scrollContent: {
        flexGrow: 1,
        justifyContent: centered ? 'center' : undefined,
        paddingHorizontal: edgeToEdge ? 0 : r.ms(r.isCompact ? 12 : 20),
        paddingVertical: edgeToEdge ? 0 : r.ms(r.isCompact ? 12 : 18),
      },
    });
    return {
      ...sheet,
      safeArea: [theme.styles.Bg, theme.styles.container.flex],
      body: theme.styles.container.flex,
    };
  }, [theme, r, centered, edgeToEdge]);
}
