import { BlurView } from 'expo-blur';
import { useEffect, useId, useMemo, useRef } from 'react';
import { ActivityIndicator, BackHandler, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useBottomSheetPortal } from './BottomSheet';
import { BrandMark } from './Brand';
import { displayFont } from './theme';

type LoadingModalProps = {
  open: boolean;
  title: string;
  message?: string;
};

/**
 * Branded TailorCare loading modal with blurred backdrop and spinner shown during mutations.
 */
export function LoadingModal({ open, title, message }: LoadingModalProps) {
  const styles = useStyles();
  const { theme } = useTheme();
  const portal = useBottomSheetPortal();
  const portalId = useId();

  useEffect(() => {
    if (!portal || !open) return;
    // Consume hardware back presses while an update is in flight.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [portal, open]);

  const overlay = open ? (
    <View accessibilityViewIsModal role="alertdialog" aria-busy style={styles.backdrop}>
      <BlurView
        blurTarget={portal?.blurTarget}
        blurMethod="dimezisBlurView"
        intensity={Platform.OS === 'android' ? 40 : 30}
        blurReductionFactor={3}
        tint={theme.isDark ? 'dark' : 'default'}
        pointerEvents="none"
        style={styles.blur}
      />
      <View pointerEvents="none" style={styles.scrim} />
      <View style={styles.card}>
        <View style={styles.brandHeader}>
          <BrandMark inverse symbol showTagline />
        </View>
        <View style={styles.body}>
          <View style={styles.spinnerRing}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
          <View style={styles.copy}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {!!message && (
              <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
            )}
          </View>
        </View>
      </View>
    </View>
  ) : null;

  const wasOpen = useRef(false);
  useEffect(() => {
    if (!portal) return;
    if (open) {
      wasOpen.current = true;
      portal.set(portalId, overlay);
    } else if (wasOpen.current) {
      wasOpen.current = false;
      portal.set(portalId, null);
    }
  });

  useEffect(() => {
    if (!portal) return;
    return () => portal.set(portalId, null);
  }, [portal, portalId]);

  if (portal) return null;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => {}}>
      {overlay}
    </Modal>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      backdropBase: {
        zIndex: 1300,
        justifyContent: 'center',
        alignItems: 'center',
        padding: r.ms(20),
      },
      scrimBase: {
        backgroundColor: theme.isDark ? 'rgba(12, 8, 12, 0.56)' : 'rgba(31, 18, 28, 0.34)',
      },
      card: {
        width: '100%',
        maxWidth: 360,
        borderRadius: r.ms(22),
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: '#2D202C',
        shadowOpacity: 0.24,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 16,
      },
      brandHeader: {
        backgroundColor: theme.colors.brandBackdrop,
        paddingHorizontal: r.ms(18),
        paddingVertical: r.ms(12),
        flexDirection: 'row',
        alignItems: 'center',
      },
      body: {
        padding: r.ms(20),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(16),
      },
      spinnerRing: {
        width: r.ms(54),
        height: r.ms(54),
        borderRadius: r.ms(18),
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      },
      copy: {
        flex: 1,
        minWidth: 0,
        gap: r.ms(4),
      },
      title: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(18),
        color: theme.colors.primary,
      },
      message: {
        fontSize: r.fs(13.5),
        lineHeight: r.ms(19),
        color: theme.colors.textMuted,
      },
    });
    return {
      ...sheet,
      backdrop: [StyleSheet.absoluteFill, sheet.backdropBase],
      blur: StyleSheet.absoluteFill,
      scrim: [StyleSheet.absoluteFill, sheet.scrimBase],
    };
  }, [theme, r]);
}
