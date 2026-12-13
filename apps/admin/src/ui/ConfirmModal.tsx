import { BlurView } from 'expo-blur';
import { useEffect, useId, useMemo, useRef } from 'react';
import { BackHandler, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { usePreferences } from '../features/preferences/Provider';
import { useBottomSheetPortal } from './BottomSheet';
import { BrandMark } from './Brand';
import { Button } from './Controls';
import { Icon } from './Icon';
import { displayFont } from './theme';

type ConfirmModalProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Branded TailorCare confirmation modal with blurred backdrop and plum header strip.
 */
export function ConfirmModal({ open, title, message, confirmLabel, busy = false, onConfirm, onCancel }: ConfirmModalProps) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const portal = useBottomSheetPortal();
  const portalId = useId();

  useEffect(() => {
    if (!portal || !open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onCancel();
      return true;
    });
    return () => subscription.remove();
  }, [portal, open, busy, onCancel]);

  const overlay = open ? (
    <View accessibilityViewIsModal role="alertdialog" style={styles.backdrop}>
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
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        disabled={busy}
        onPress={onCancel}
        style={styles.dismissOverlay}
      />
      <View style={styles.card}>
        <View style={styles.brandHeader}>
          <BrandMark inverse symbol showTagline />
          <View aria-hidden style={styles.alertBadge}>
            <Icon name="clock" tint={theme.colors.danger} size={18} />
          </View>
        </View>
        <View style={styles.body}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <Button kind="secondary" disabled={busy} onPress={onCancel}>
              {t('cancel')}
            </Button>
            <Button kind="danger" disabled={busy} onPress={onConfirm}>
              {confirmLabel}
            </Button>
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

  if (!open || portal) return null;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => { if (!busy) onCancel(); }}>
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
        justifyContent: 'center',
        alignItems: 'center',
        padding: r.ms(20),
      },
      scrimBase: {
        backgroundColor: theme.isDark ? 'rgba(12, 8, 12, 0.52)' : 'rgba(31, 18, 28, 0.28)',
      },
      dismissOverlay: StyleSheet.absoluteFill,
      card: {
        width: '100%',
        maxWidth: 420,
        borderRadius: r.ms(22),
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: '#2D202C',
        shadowOpacity: 0.24,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      },
      brandHeader: {
        backgroundColor: theme.colors.brandBackdrop,
        paddingHorizontal: r.ms(18),
        paddingVertical: r.ms(14),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
      },
      alertBadge: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.dangerSurface,
        alignItems: 'center',
        justifyContent: 'center',
      },
      body: {
        padding: r.ms(18),
        gap: r.ms(10),
      },
      title: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(20),
        color: theme.colors.primary,
      },
      message: {
        fontSize: r.fs(14),
        lineHeight: r.ms(20),
        color: theme.colors.text,
      },
      actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: r.ms(8),
        marginTop: r.ms(6),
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
