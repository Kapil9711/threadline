import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Image,
  Modal,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CustomerOrderTab, CustomerSession } from '../api/types';
import { Button } from './Controls';
import { Icon } from './Icon';
import { displayFont } from './theme';

const splashMark = require('../../assets/branding/splash-mark.png');

type Props = {
  open: boolean;
  session: CustomerSession | null;
  activeTab: CustomerOrderTab;
  onSelectTab: (tab: CustomerOrderTab) => void;
  onSignOut: () => void;
  onClose: () => void;
};

/**
 * Slide-in navigation drawer for Sunrise Tailors customer portal with account profile and sign-out action.
 */
export function CustomerDrawer({ open, session, activeTab, onSelectTab, onSignOut, onClose }: Props) {
  const { theme } = useTheme();
  const r = theme.responsive;
  const insets = useSafeAreaInsets();
  const drawerWidth = Math.min(r.width * 0.82, r.ms(310));
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduceMotion(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (open) {
      setMounted(true);
      if (reduceMotion) {
        progress.setValue(1);
      } else {
        Animated.timing(progress, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
      return;
    }
    if (!mounted) return;
    if (reduceMotion) {
      progress.setValue(0);
      setMounted(false);
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [open, mounted, reduceMotion, progress]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const styles = useStyles({ drawerWidth, progress, topInset: insets.top, bottomInset: insets.bottom });

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View style={styles.backdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={onClose}
            style={styles.backdropPress}
          />
        </Animated.View>

        <Animated.View accessibilityViewIsModal style={styles.drawer}>
          <View style={styles.drawerHeader}>
            <View style={styles.brandRow}>
              <Image source={splashMark} style={styles.logo} resizeMode="contain" />
              <View style={styles.brandTextWrap}>
                <Text numberOfLines={1} style={styles.brandTitle}>
                  {session?.shopName || 'Sunrise Tailors'}
                </Text>
                <Text style={styles.brandSubtitle}>CUSTOMER PORTAL</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close menu"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Icon name="close" size={18} tint="#FFFDF9" />
            </Pressable>
          </View>

          <View style={styles.body}>
            {session && (
              <View style={styles.profileCard}>
                <View style={styles.avatar}>
                  <Icon name="user" size={20} tint={theme.colors.primary} />
                </View>
                <View style={styles.profileText}>
                  <Text numberOfLines={1} style={styles.customerName}>{session.customer.name}</Text>
                  <Text numberOfLines={1} style={styles.customerPhone}>{session.customer.phone}</Text>
                </View>
                {session.customer.verified && (
                  <View style={styles.verifiedBadge}>
                    <Icon name="check" size={13} tint={theme.colors.primary} />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.navSection}>
              <Text style={styles.sectionLabel}>MY ORDERS</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: activeTab === 'active' }}
                onPress={() => {
                  onSelectTab('active');
                  onClose();
                }}
                style={styles.navItem(activeTab === 'active')}
              >
                <Icon
                  name="orders"
                  size={18}
                  tint={activeTab === 'active' ? theme.colors.primary : theme.colors.textMuted}
                />
                <Text style={styles.navText(activeTab === 'active')}>Active Orders</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: activeTab === 'history' }}
                onPress={() => {
                  onSelectTab('history');
                  onClose();
                }}
                style={styles.navItem(activeTab === 'history')}
              >
                <Icon
                  name="store"
                  size={18}
                  tint={activeTab === 'history' ? theme.colors.primary : theme.colors.textMuted}
                />
                <Text style={styles.navText(activeTab === 'history')}>Completed & Cancelled</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.footer}>
            <Button
              kind="danger"
              icon="logout"
              onPress={() => {
                onClose();
                onSignOut();
              }}
            >
              Sign Out
            </Button>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function useStyles({
  drawerWidth,
  progress,
  topInset,
  bottomInset,
}: {
  drawerWidth: number;
  progress: Animated.Value;
  topInset: number;
  bottomInset: number;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const backdropOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
    const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] });

    const sheet = StyleSheet.create({
      root: { flex: 1, flexDirection: 'row' },
      backdrop: {
        backgroundColor: 'rgba(18, 15, 36, 0.56)',
      },
      backdropPress: { flex: 1 },
      drawer: {
        width: drawerWidth,
        height: '100%',
        backgroundColor: theme.colors.surface,
        borderRightWidth: 1,
        borderRightColor: theme.colors.border,
        shadowColor: '#000',
        shadowOpacity: 0.24,
        shadowRadius: 16,
        elevation: 12,
      },
      drawerHeader: {
        backgroundColor: theme.colors.brandBackdrop,
        paddingTop: topInset + r.ms(16),
        paddingBottom: r.ms(18),
        paddingHorizontal: r.ms(16),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
      },
      brandRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: r.ms(10) },
      logo: { width: r.ms(38), height: r.ms(38), borderRadius: r.ms(10) },
      brandTextWrap: { flex: 1, minWidth: 0 },
      brandTitle: {
        fontFamily: displayFont,
        fontSize: r.fs(18),
        fontWeight: '700',
        color: '#FFFDF9',
      },
      brandSubtitle: {
        fontSize: r.fs(10),
        fontWeight: '700',
        letterSpacing: 1.2,
        color: theme.colors.accent,
        marginTop: r.ms(2),
      },
      closeButton: {
        width: r.ms(36),
        height: r.ms(36),
        borderRadius: r.ms(12),
        backgroundColor: 'rgba(255, 255, 255, 0.14)',
        alignItems: 'center',
        justifyContent: 'center',
      },
      body: { flex: 1, padding: r.ms(16), gap: r.ms(20) },
      profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
        padding: r.ms(12),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      avatar: {
        width: r.ms(40),
        height: r.ms(40),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      profileText: { flex: 1, minWidth: 0, gap: r.ms(2) },
      customerName: { fontSize: r.fs(14.5), fontWeight: '700', color: theme.colors.text },
      customerPhone: { fontSize: r.fs(12.5), color: theme.colors.textMuted },
      verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(4),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.blush,
      },
      verifiedText: { fontSize: r.fs(11), fontWeight: '700', color: theme.colors.primary },
      navSection: { gap: r.ms(8) },
      sectionLabel: {
        fontSize: r.fs(11),
        fontWeight: '700',
        letterSpacing: 1,
        color: theme.colors.textMuted,
        paddingHorizontal: r.ms(4),
      },
      navItemBase: {
        minHeight: r.ms(46),
        borderRadius: r.ms(14),
        paddingHorizontal: r.ms(12),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
        borderWidth: 1,
      },
      navTextBase: { fontSize: r.fs(14.5), fontWeight: '600', flexShrink: 1 },
      footer: {
        paddingHorizontal: r.ms(16),
        paddingTop: r.ms(12),
        paddingBottom: Math.max(bottomInset, r.ms(16)) + r.ms(8),
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
      },
      pressed: { opacity: 0.8 },
    });

    return {
      root: sheet.root,
      backdrop: [StyleSheet.absoluteFill, sheet.backdrop, { opacity: backdropOpacity }],
      backdropPress: sheet.backdropPress,
      drawer: [sheet.drawer, { transform: [{ translateX }] }],
      drawerHeader: sheet.drawerHeader,
      brandRow: sheet.brandRow,
      logo: sheet.logo,
      brandTextWrap: sheet.brandTextWrap,
      brandTitle: sheet.brandTitle,
      brandSubtitle: sheet.brandSubtitle,
      closeButton: sheet.closeButton,
      body: sheet.body,
      profileCard: sheet.profileCard,
      avatar: sheet.avatar,
      profileText: sheet.profileText,
      customerName: sheet.customerName,
      customerPhone: sheet.customerPhone,
      verifiedBadge: sheet.verifiedBadge,
      verifiedText: sheet.verifiedText,
      navSection: sheet.navSection,
      sectionLabel: sheet.sectionLabel,
      footer: sheet.footer,
      navItem: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.navItemBase,
        {
          backgroundColor: selected ? theme.colors.blush : 'transparent',
          borderColor: selected ? theme.colors.primary : 'transparent',
        },
        pressed && sheet.pressed,
      ],
      navText: (selected: boolean) => [
        sheet.navTextBase,
        { color: selected ? theme.colors.primary : theme.colors.text },
      ],
    };
  }, [theme, r, drawerWidth, progress, topInset, bottomInset]);
}
