import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, Keyboard, PanResponder, Platform, Pressable, ScrollView, StyleSheet,
  Text, View, findNodeHandle, useWindowDimensions,
} from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Role } from '../api/types';
import { useFeatures } from '../features/access/queries';
import { activeClientStore } from '../features/access/store';
import { useSignOut } from '../features/auth/queries';
import { useSession } from '../features/auth/use-session';
import { completedSwipe, customFeatureNavItems, type CustomFeatureNavItem, isActiveTab, isHorizontalSwipe, shopTabs, type ShopTab } from '../features/navigation/shop-navigation';
import { usePreferences } from '../features/preferences/Provider';
import { BottomDock } from './BottomDock';
import { BrandMark } from './Brand';
import { buttonLabelTypography } from './button-typography';
import { Button } from './Controls';
import { Icon, type IconName } from './Icon';
import { Screen } from './Screen';

const webSwipeSurface = Platform.OS === 'web' ? { flex: 1, touchAction: 'pan-y' } : undefined;

const drawerRestoreStore = createStore<{ reopenOnReturn: boolean }>(() => ({ reopenOnReturn: false }));
export const WideShellContext = createContext(false);
type DrawerRoute = ShopTab['route'] | '/settings' | '/clients' | '/roles' | '/features' | '/customers/approve' | `/features/${string}`;

type LayoutProps = PropsWithChildren<{
  role: Role;
  header?: ReactNode;
  keyboardAvoiding?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  onEndReached?: () => void;
  onTabChange?: (route: ShopTab['route']) => void;
  renderPager?: (options: {
    openDrawer: () => void;
    onDrawerDrag: (dx: number) => void;
    onDrawerCancel: () => void;
    reduceMotion: boolean;
    instantTab: boolean;
    wide: boolean;
    keyboardOffset: number;
  }) => ReactNode;
}>;

export function ShopNavigation({ role, children, onTabChange, renderPager, ...screenProps }: LayoutProps) {
  const r = useResponsive();
  const { t } = usePreferences();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();
  const activePermissions = useStore(activeClientStore, (state) => state.permissions);
  const effectivePermissions = activePermissions ?? (session?.account.rbacRoleId ? (session.account.permissions ?? []) : null);
  const featuresQuery = useFeatures();
  const tabs = shopTabs(role, effectivePermissions);
  const featureItems = customFeatureNavItems(
    session?.account,
    activePermissions,
    session?.account.role === 'admin' ? featuresQuery.data : undefined,
  );
  const showFallbackApprovals = session?.account.role === 'admin' && activePermissions === null && !featureItems.some((item) => item.isApproval);
  const wide = !r.isCompact && fontScale < 1.4;
  const hasExternalSidebar = useContext(WideShellContext);
  const drawerWidth = Math.min(r.width * 0.82, r.ms(300));
  const drawerProgress = useRef(new Animated.Value(0)).current;
  const styles = useStyles({ wide, topInset: insets.top, drawerWidth, drawerProgress });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [instantTab, setInstantTab] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const menu = useRef<ComponentRef<typeof Pressable>>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  function openDrawer() {
    setDrawerMounted(true);
    setDrawerOpen(true);
    if (reduceMotion) {
      drawerProgress.setValue(1);
    } else {
      Animated.timing(drawerProgress, {
        toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }).start();
    }
  }

  function closeDrawer() {
    setDrawerOpen(false);
    if (reduceMotion) {
      drawerProgress.setValue(0);
      setDrawerMounted(false);
      requestAnimationFrame(() => focusControl(menu.current));
    } else {
      Animated.timing(drawerProgress, {
        toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setDrawerMounted(false);
        requestAnimationFrame(() => focusControl(menu.current));
      });
    }
  }

  function onDrawerDrag(dx: number) {
    if (!drawerMounted) setDrawerMounted(true);
    if (!reduceMotion && drawerWidth > 0) {
      drawerProgress.setValue(Math.max(0, Math.min(1, dx / drawerWidth)));
    }
  }

  function onDrawerCancel() {
    setDrawerOpen(false);
    if (reduceMotion) {
      drawerProgress.setValue(0);
      setDrawerMounted(false);
    } else {
      Animated.timing(drawerProgress, {
        toValue: 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setDrawerMounted(false);
      });
    }
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDrawer();
      return true;
    });
    return () => subscription.remove();
  }, [drawerOpen]);


  const isAdmin = session?.account.role === 'admin';
  const signOut = useSignOut();

  useFocusEffect(
    useCallback(() => {
      if (wide) {
        drawerRestoreStore.setState({ reopenOnReturn: false });
        return;
      }
      if (drawerRestoreStore.getState().reopenOnReturn) {
        drawerRestoreStore.setState({ reopenOnReturn: false });
        setDrawerMounted(true);
        setDrawerOpen(true);
        if (reduceMotion) {
          drawerProgress.setValue(1);
        } else {
          Animated.timing(drawerProgress, {
            toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true,
          }).start();
        }
      }
    }, [wide, reduceMotion, drawerProgress]),
  );

  function go(route: DrawerRoute) {
    if (route === pathname) {
      if (drawerOpen) closeDrawer();
      return;
    }
    const isStandalone = route === '/settings' || route === '/clients' || route === '/roles' || route === '/features' || route === '/customers/approve' || route.startsWith('/features/');
    drawerRestoreStore.setState({ reopenOnReturn: !wide && isStandalone });
    Keyboard.dismiss();
    if (!isStandalone && onTabChange) {
      if (drawerOpen) {
        setInstantTab(true);
        onTabChange(route as ShopTab['route']);
        closeDrawer();
      } else {
        setInstantTab(false);
        onTabChange(route as ShopTab['route']);
      }
    } else if (isStandalone) {
      router.push(route);
      if (drawerOpen) {
        setTimeout(() => {
          setDrawerOpen(false);
          setDrawerMounted(false);
          drawerProgress.setValue(0);
        }, 280);
      }
    } else {
      if (drawerOpen) closeDrawer();
      router.navigate(route);
    }
  }

  const openMenu = <MenuButton buttonRef={menu} name="menu" label={t('shopMenu')} expanded={drawerOpen} onPress={openDrawer} />;
  const footer = wide ? undefined : <BottomDock tabs={tabs} pathname={pathname} reduceMotion={reduceMotion} onNavigate={go} />;
  const rail = wide && !hasExternalSidebar && (
    <ShopSidebarContent
      tabs={tabs}
      featureItems={featureItems}
      showFallbackApprovals={showFallbackApprovals}
      pathname={pathname}
      isAdmin={isAdmin}
      topInset={insets.top}
      onNavigate={go}
      onSignOut={signOut}
    />
  );
  const drawerView = !wide && drawerMounted && (
    <ShopDrawer
      tabs={tabs}
      featureItems={featureItems}
      showFallbackApprovals={showFallbackApprovals}
      pathname={pathname}
      width={drawerWidth}
      topInset={insets.top}
      progress={drawerProgress}
      onNavigate={go}
      onClose={closeDrawer}
      reduceMotion={reduceMotion}
    />
  );

  if (renderPager) {
    return <View style={styles.root}>
      {drawerView}
      <Animated.View style={styles.screenSlide}>
        <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.safeArea}>
          <View style={styles.layout}>
            {rail}
            <View style={styles.pager}>
              {renderPager({
                openDrawer: wide ? () => undefined : openDrawer,
                onDrawerDrag: wide ? () => undefined : onDrawerDrag,
                onDrawerCancel: wide ? () => undefined : onDrawerCancel,
                reduceMotion,
                instantTab,
                wide,
                keyboardOffset: 0,
              })}
            </View>
          </View>
          {footer}
        </SafeAreaView>
        {!wide && drawerMounted && (
          <Animated.View pointerEvents={drawerOpen ? 'auto' : 'none'} style={styles.scrim}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('closeShopMenu')} onPress={closeDrawer} style={styles.scrimTouch} />
          </Animated.View>
        )}
      </Animated.View>
    </View>;
  }

  return <View style={styles.root}>
    {drawerView}
    <Animated.View style={styles.screenSlide}>
      <View style={styles.layout}>
        {rail}
        <Screen {...screenProps} centered={false} edgeToEdge safeEdges={['left', 'right', 'bottom']} footer={footer}>
          {children}
        </Screen>
      </View>
      {drawerMounted && (
        <Animated.View pointerEvents={drawerOpen ? 'auto' : 'none'} style={styles.scrim}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('closeShopMenu')} onPress={closeDrawer} style={styles.scrimTouch} />
        </Animated.View>
      )}
    </Animated.View>
  </View>;
}

function NavigationItem({ tab, selected, drawer = false, onPress }: {
  tab: ShopTab; selected: boolean; drawer?: boolean; onPress: () => void;
}) {
  const { theme } = useTheme();
  const r = useResponsive();
  const { t } = usePreferences();
  const [focused, setFocused] = useState(false);
  const tint = selected ? theme.colors.primary : theme.colors.textMuted;
  const styles = useNavigationItemStyles({ focused, selected, tint });
  return <Pressable accessibilityRole={drawer ? 'button' : 'tab'} accessibilityState={{ selected }} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={styles.pressable}>
    <View aria-hidden style={styles.icon}>
      <Icon name={tab.icon} size={r.ms(19)} tint={tint} />
    </View>
    <Text style={styles.label}>
      {t(tab.label)}
    </Text>
  </Pressable>;
}

function MenuButton({ name, label, expanded, onPress, buttonRef }: {
  name: IconName; label: string; expanded?: boolean; onPress: () => void;
  buttonRef?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const r = useResponsive();
  const [focused, setFocused] = useState(false);
  const styles = useMenuButtonStyles({ focused });
  return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }}
    onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={styles.pressable}><Icon name={name} size={r.ms(21)} /></Pressable>;
}

/**
 * Persistent left sidebar rendered at the (shop) layout level on foldables and tablets
 * so stack transitions only animate the content stage.
 */
export function ShopSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const signOut = useSignOut();
  const activePermissions = useStore(activeClientStore, (state) => state.permissions);
  const effectivePermissions = activePermissions ?? (session?.account.rbacRoleId ? (session.account.permissions ?? []) : null);
  const featuresQuery = useFeatures();
  const tabs = shopTabs(session?.account.role ?? 'client', effectivePermissions);
  const isAdmin = session?.account.role === 'admin';
  const featureItems = customFeatureNavItems(
    session?.account,
    activePermissions,
    isAdmin ? featuresQuery.data : undefined,
  );
  const showFallbackApprovals = session?.account.role === 'admin' && activePermissions === null && !featureItems.some((item) => item.isApproval);

  function navigateFromSidebar(route: DrawerRoute) {
    if (route === pathname) return;
    Keyboard.dismiss();
    const isStandalone = route === '/settings' || route === '/clients' || route === '/roles' || route === '/features' || route === '/customers/approve' || route.startsWith('/features/');
    if (isStandalone) router.push(route);
    else router.navigate(route);
  }

  return (
    <ShopSidebarContent
      tabs={tabs}
      featureItems={featureItems}
      showFallbackApprovals={showFallbackApprovals}
      pathname={pathname}
      isAdmin={isAdmin}
      topInset={insets.top}
      onNavigate={navigateFromSidebar}
      onSignOut={signOut}
    />
  );
}

function ShopSidebarContent({ tabs, featureItems, showFallbackApprovals, pathname, isAdmin, topInset, onNavigate, onSignOut }: {
  tabs: readonly ShopTab[];
  featureItems: readonly CustomFeatureNavItem[];
  showFallbackApprovals: boolean;
  pathname: string;
  isAdmin: boolean;
  topInset: number;
  onNavigate: (route: DrawerRoute) => void;
  onSignOut: () => void;
}) {
  const { t } = usePreferences();
  const styles = useSidebarStyles(topInset);
  return (
    <View style={styles.rail}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.railContent}>
        <View style={styles.railBrand}>
          <BrandMark symbol showTagline />
        </View>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {tabs.map((tab) => (
            <NavigationItem
              key={tab.route}
              tab={tab}
              drawer
              selected={isActiveTab(pathname, tab)}
              onPress={() => onNavigate(tab.route)}
            />
          ))}
        </View>
        {showFallbackApprovals && (
          <DrawerLink icon="check" label={t('customerApprovals')} selected={pathname === '/customers/approve'} onPress={() => onNavigate('/customers/approve')} />
        )}
        {featureItems.map((item) => (
          <DrawerLink
            key={item.key}
            icon={item.icon}
            label={item.label}
            selected={pathname === item.route}
            onPress={() => onNavigate(item.route)}
          />
        ))}
        {isAdmin && (
          <View style={styles.railSection}>
            <Text accessibilityRole="header" style={styles.railSectionLabel}>{t('accessManagement')}</Text>
            <DrawerLink icon="store" label={t('clients')} selected={pathname.startsWith('/clients')} onPress={() => onNavigate('/clients')} />
            <DrawerLink icon="settings" label={t('roles')} selected={pathname.startsWith('/roles')} onPress={() => onNavigate('/roles')} />
            <DrawerLink icon="overview" label={t('features')} selected={pathname.startsWith('/features')} onPress={() => onNavigate('/features')} />
          </View>
        )}
        <View style={styles.railFooter}>
          <DrawerLink icon="settings" label={t('settings')} selected={pathname === '/settings'} onPress={() => onNavigate('/settings')} />
          <DrawerLink icon="signOut" label={t('signOut')} danger onPress={onSignOut} />
        </View>
      </ScrollView>
    </View>
  );
}

function useSidebarStyles(topInset: number) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    rail: {
      width: r.ms(232),
      alignSelf: 'stretch',
      backgroundColor: theme.colors.surface,
      borderRightWidth: 1,
      borderColor: theme.colors.border,
    },
    railContent: {
      flexGrow: 1,
      paddingHorizontal: r.ms(12),
      paddingTop: topInset,
      paddingBottom: r.ms(14),
      gap: r.ms(12),
    },
    railBrand: { paddingHorizontal: r.ms(6), paddingBottom: r.ms(6) },
    tabs: { gap: r.ms(4) },
    railSection: {
      paddingTop: r.ms(10),
      borderTopWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(4),
    },
    railSectionLabel: {
      fontSize: r.fs(11),
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      color: theme.colors.textMuted,
      paddingHorizontal: r.ms(9),
      paddingBottom: r.ms(2),
    },
    railFooter: {
      marginTop: 'auto',
      paddingTop: r.ms(10),
      borderTopWidth: 1,
      borderColor: theme.colors.border,
      gap: r.ms(4),
    },
  }), [theme, r, topInset]);
}

function ShopDrawer({ tabs, featureItems, showFallbackApprovals, pathname, width, topInset, progress, onNavigate, onClose, reduceMotion }: {
  tabs: readonly ShopTab[];
  featureItems: readonly CustomFeatureNavItem[];
  showFallbackApprovals: boolean;
  pathname: string;
  width: number;
  topInset: number;
  progress: Animated.Value;
  onNavigate: (route: DrawerRoute) => void;
  onClose: () => void;
  reduceMotion: boolean;
}) {
  const { t } = usePreferences();
  const { session } = useSession();
  const isAdmin = session?.account.role === 'admin';
  const signOut = useSignOut();
  const styles = useShopDrawerStyles({ width, topInset, progress });
  const close = useRef<ComponentRef<typeof Pressable>>(null);

  const pan = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) => numberActiveTouches === 1 && dx < 0 && isHorizontalSwipe(dx, dy),
    onPanResponderMove: (_, { dx }) => {
      if (!reduceMotion && width > 0) {
        progress.setValue(Math.max(0, Math.min(1, 1 + dx / width)));
      }
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx < 0 && (completedSwipe(gesture) || gesture.dx <= -width * 0.28)) onClose();
      else if (!reduceMotion) {
        Animated.timing(progress, { toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => {
      if (!reduceMotion) {
        Animated.timing(progress, { toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      }
    },
  });

  useEffect(() => {
    focusControl(close.current);
  }, []);

  return (
    <Animated.View accessibilityViewIsModal style={styles.drawer} {...pan.panHandlers}>
      <SafeAreaView edges={['left', 'bottom']} style={styles.safeArea}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <BrandMark symbol />
            <MenuButton buttonRef={close} name="close" label={t('closeShopMenu')} onPress={onClose} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>{t('shopMenu')}</Text>
          <View style={styles.tabs}>
            {tabs.map(tab => <NavigationItem key={tab.route} tab={tab} drawer selected={isActiveTab(pathname, tab)} onPress={() => onNavigate(tab.route)} />)}
          </View>
          {showFallbackApprovals && (
            <DrawerLink icon="check" label={t('customerApprovals')} selected={pathname === '/customers/approve'} onPress={() => onNavigate('/customers/approve')} />
          )}
          {featureItems.map((item) => (
            <DrawerLink
              key={item.key}
              icon={item.icon}
              label={item.label}
              selected={pathname === item.route}
              onPress={() => onNavigate(item.route)}
            />
          ))}
          {isAdmin && (
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionLabel}>{t('accessManagement')}</Text>
              <DrawerLink icon="store" label={t('clients')} selected={pathname.startsWith('/clients')} onPress={() => onNavigate('/clients')} />
              <DrawerLink icon="settings" label={t('roles')} selected={pathname.startsWith('/roles')} onPress={() => onNavigate('/roles')} />
              <DrawerLink icon="overview" label={t('features')} selected={pathname.startsWith('/features')} onPress={() => onNavigate('/features')} />
            </View>
          )}
          <View style={styles.footer}>
            <DrawerLink icon="settings" label={t('settings')} selected={pathname === '/settings'} onPress={() => onNavigate('/settings')} />
            <DrawerLink icon="signOut" label={t('signOut')} danger onPress={() => { onClose(); signOut(); }} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  );
}

function DrawerLink({ icon, label, selected = false, danger = false, onPress }: {
  icon: IconName;
  label: string;
  selected?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const tint = danger ? theme.colors.danger : selected ? theme.colors.primary : theme.colors.text;
  const styles = useNavigationItemStyles({ focused, selected, tint });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected ? { selected: true } : undefined}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={styles.pressable}
    >
      <View style={styles.icon}><Icon name={icon} tint={tint} size={theme.tokens.icon.sm} /></View>
      <Text numberOfLines={1} style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function focusControl(control: ComponentRef<typeof Pressable> | null) {
  if (!control) return;
  if (Platform.OS === 'web') {
    control.focus();
    return;
  }
  const handle = findNodeHandle(control);
  if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
}

function useShopDrawerStyles({ width, topInset, progress }: { width: number; topInset: number; progress: Animated.Value }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
    const sheet = StyleSheet.create({
      drawerBase: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        zIndex: 20,
        borderRightWidth: 1,
        borderColor: theme.colors.border,
      },
      content: {
        flexGrow: 1,
        paddingHorizontal: r.ms(14),
        paddingTop: topInset,
        paddingBottom: r.ms(14),
        gap: r.ms(12),
      },
      section: {
        paddingTop: r.ms(12),
        borderTopWidth: 1,
        borderColor: theme.colors.border,
        gap: r.ms(4),
      },
      sectionLabel: {
        fontSize: r.fs(11.5),
        fontWeight: '700',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
        paddingHorizontal: r.ms(9),
        paddingBottom: r.ms(4),
      },
      footer: {
        marginTop: 'auto',
        paddingTop: r.ms(12),
        borderTopWidth: 1,
        borderColor: theme.colors.border,
        gap: r.ms(4),
      },
    });
    return {
      safeArea: theme.styles.container.flex,
      content: sheet.content,
      header: [theme.styles.row, theme.styles.alignItems.center, theme.styles.justifyContent.spaceBetween, theme.styles.g2],
      title: [theme.styles.H5, theme.styles.text.primary],
      tabs: theme.styles.g1,
      section: sheet.section,
      sectionLabel: sheet.sectionLabel,
      footer: sheet.footer,
      drawer: [webSwipeSurface, sheet.drawerBase, { width, backgroundColor: theme.colors.surface, transform: [{ translateX }] }],
    };
  }, [theme, r, width, topInset, progress]);
}

function useMenuButtonStyles({ focused }: { focused: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    return {
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        width: Math.max(44, r.ms(44)), height: Math.max(44, r.ms(44)), borderRadius: r.ms(14),
        alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.colors.blush : theme.colors.surface,
        borderWidth: 1, borderColor: focused ? theme.colors.primary : theme.colors.border,
      }),
    };
  }, [theme, r, focused]);
}

function useNavigationItemStyles({ focused, selected, tint }: { focused: boolean; selected: boolean; tint: string }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      icon: {
        alignItems: 'center', justifyContent: 'center', width: r.ms(30), height: r.ms(26),
      },
      label: { color: tint, flexShrink: 1, ...buttonLabelTypography(r.fs(14)), fontWeight: selected ? '700' : '500' },
    });
    return {
      ...sheet,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: r.ms(9),
        paddingVertical: r.ms(5), paddingHorizontal: r.ms(9), borderRadius: r.ms(17),
        borderWidth: 1, borderColor: focused ? theme.colors.primary : 'transparent',
        backgroundColor: pressed || selected ? theme.colors.blush : 'transparent',
      }),
    };
  }, [theme, r, focused, selected, tint]);
}

function useStyles({ wide, topInset, drawerWidth, drawerProgress }: {
  wide: boolean;
  topInset: number;
  drawerWidth: number;
  drawerProgress: Animated.Value;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const screenTranslateX = drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [0, drawerWidth] });
    const scrimOpacity = drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.32] });
    const sheet = StyleSheet.create({
      root: { flex: 1, overflow: 'hidden', backgroundColor: theme.colors.background },
      rail: {
        width: r.ms(232),
        alignSelf: 'stretch',
        backgroundColor: theme.colors.surface,
        borderRightWidth: 1,
        borderColor: theme.colors.border,
      },
      railContent: {
        flexGrow: 1,
        paddingHorizontal: r.ms(12),
        paddingTop: topInset,
        paddingBottom: r.ms(14),
        gap: r.ms(12),
      },
      railBrand: {
        paddingHorizontal: r.ms(6),
        paddingBottom: r.ms(6),
      },
      railSection: {
        paddingTop: r.ms(10),
        borderTopWidth: 1,
        borderColor: theme.colors.border,
        gap: r.ms(4),
      },
      railSectionLabel: {
        fontSize: r.fs(11),
        fontWeight: '700',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
        paddingHorizontal: r.ms(9),
        paddingBottom: r.ms(2),
      },
      railFooter: {
        marginTop: 'auto',
        paddingTop: r.ms(10),
        borderTopWidth: 1,
        borderColor: theme.colors.border,
        gap: r.ms(4),
      },
      layout: { flex: 1, flexDirection: wide ? 'row' : 'column', width: '100%' },
      pager: { flex: 1, minWidth: 0 },
      scrimBase: { backgroundColor: 'rgba(31, 18, 28, 1)', zIndex: 10 },
    });
    return {
      root: sheet.root,
      screenSlide: [theme.styles.container.flex, { transform: [{ translateX: screenTranslateX }] }],
      scrim: [StyleSheet.absoluteFill, sheet.scrimBase, { opacity: scrimOpacity }],
      scrimTouch: StyleSheet.absoluteFill,
      rail: sheet.rail,
      railContent: sheet.railContent,
      railBrand: sheet.railBrand,
      railSection: sheet.railSection,
      railSectionLabel: sheet.railSectionLabel,
      railFooter: sheet.railFooter,
      layout: sheet.layout,
      pager: sheet.pager,
      tabs: theme.styles.g1,
      safeArea: [theme.styles.Bg, theme.styles.container.flex, webSwipeSurface],
    };
  }, [theme, r, wide, topInset, drawerWidth, drawerProgress]);
}
