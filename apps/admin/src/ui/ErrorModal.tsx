import { BlurView } from 'expo-blur';
import { useEffect, useId, useMemo, useRef } from 'react';
import { BackHandler, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { ApiError } from '../api/http';
import { usePreferences } from '../features/preferences/Provider';
import { useBottomSheetPortal } from './BottomSheet';
import { BrandMark } from './Brand';
import { Button } from './Controls';
import { Icon } from './Icon';
import { displayFont } from './theme';

type ErrorModalProps = {
  open: boolean;
  message: string;
  error?: unknown;
  onDismiss: () => void;
  onRetry?: () => void;
};

/**
 * Branded TailorCare error modal with blurred backdrop, plum header strip,
 * structured error details, and dismiss/retry actions.
 */
export function ErrorModal({ open, message, error, onDismiss, onRetry }: ErrorModalProps) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const portal = useBottomSheetPortal();
  const portalId = useId();
  const details = error instanceof ApiError ? error.fields : [];

  useEffect(() => {
    if (!portal || !open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => subscription.remove();
  }, [portal, open, onDismiss]);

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
        onPress={onDismiss}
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
          <Text accessibilityRole="header" style={styles.title}>{t('errorTitle')}</Text>
          <Text accessibilityRole="alert" style={styles.message}>{message}</Text>
          {details.length > 0 && (
            <View style={styles.details}>
              {details.map((entry, index) => (
                <Text key={`${entry.field}-${index}`} style={styles.detailItem}>
                  • {entry.message}
                </Text>
              ))}
            </View>
          )}
          <View style={styles.actions}>
            {onRetry && (
              <Button kind="secondary" onPress={() => { onDismiss(); onRetry(); }}>
                {t('retry')}
              </Button>
            )}
            <Button onPress={onDismiss}>{t('dismiss')}</Button>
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
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onDismiss}>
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
      details: {
        padding: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.dangerSurface,
        gap: r.ms(4),
      },
      detailItem: {
        fontSize: r.fs(12),
        color: theme.colors.danger,
        fontWeight: '600',
      },
      actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: r.ms(8),
        marginTop: r.ms(4),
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
