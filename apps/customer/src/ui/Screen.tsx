import type { PropsWithChildren, ReactNode } from 'react';
import { useMemo } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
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
}>;

/**
 * Shared responsive screen container with pull-to-refresh and safe-area management.
 */
export function Screen({
  children,
  centered = false,
  keyboardAvoiding = false,
  keyboardOffset = 0,
  edgeToEdge = false,
  header,
  footer,
  safeEdges,
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const styles = useStyles({ centered, edgeToEdge });
  const content = (
    <>
      {header}
      <ScrollView
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={styles.scrollContent}
      >
        {children}
      </ScrollView>
      {footer}
    </>
  );

  return (
    <SafeAreaView edges={safeEdges} style={styles.safeArea}>
      {keyboardAvoiding && Platform.OS === 'ios' ? (
        <KeyboardAvoidingView style={styles.body} behavior="padding" keyboardVerticalOffset={keyboardOffset}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.body}>{content}</View>
      )}
    </SafeAreaView>
  );
}

/**
 * Screen wrapper enabling keyboard avoidance for forms.
 */
export function KeyboardAwareScreen(props: Omit<ScreenProps, 'keyboardAvoiding'>) {
  return <Screen {...props} keyboardAvoiding />;
}

/**
 * Display heading using the Sunrise Tailors serif typeface.
 */
export function Heading({ children }: PropsWithChildren) {
  const styles = useHeadingStyles();
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

/**
 * Muted supporting body copy.
 */
export function Copy({ children }: PropsWithChildren) {
  const styles = useCopyStyles();
  return <Text style={styles.copy}>{children}</Text>;
}

function useHeadingStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    heading: {
      color: theme.colors.primary,
      fontFamily: displayFont,
      fontWeight: '700',
      fontSize: r.fs(32),
      lineHeight: r.ms(40),
    },
  }), [theme, r]);
}

function useCopyStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    copy: {
      color: theme.colors.textMuted,
      fontSize: r.fs(14),
      lineHeight: r.ms(21),
    },
  }), [theme, r]);
}

function useStyles({ centered, edgeToEdge }: { centered: boolean; edgeToEdge: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      safeArea: { flex: 1, backgroundColor: theme.colors.background },
      body: { flex: 1 },
      scrollContent: {
        flexGrow: 1,
        justifyContent: centered ? 'center' : undefined,
        paddingHorizontal: edgeToEdge ? 0 : r.ms(r.isCompact ? 14 : 22),
        paddingVertical: edgeToEdge ? 0 : r.ms(r.isCompact ? 14 : 20),
      },
    });
    return sheet;
  }, [theme, r, centered, edgeToEdge]);
}
