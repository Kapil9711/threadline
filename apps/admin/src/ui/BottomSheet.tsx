import { BlurTargetView, BlurView } from 'expo-blur';
import {
  type ComponentRef, createContext, type PropsWithChildren, type ReactNode, type RefObject,
  useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import {
  AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable,
  ScrollView, StyleSheet, Text, View, findNodeHandle,
} from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences } from '../features/preferences/Provider';
import { shouldDismissSheet } from './bottom-sheet-gesture';
import { buttonLabelTypography } from './button-typography';
import { Icon } from './Icon';

type PortalRegistry = {
  set: (id: string, node: ReactNode | null) => void;
  subscribe: (listener: () => void) => () => void;
  snapshot: () => [string, ReactNode][];
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
};

const BottomSheetPortalContext = createContext<PortalRegistry | null>(null);

export function useBottomSheetPortal() {
  return useContext(BottomSheetPortalContext);
}

/**
 * Provides a same-window portal and Android BlurTargetView ref so expo-blur
 * BlurView blurs the underlying app content natively on Android and iOS.
 */
export function BottomSheetPortalProvider({ children }: PropsWithChildren) {
  const entries = useRef(new Map<string, ReactNode>());
  const listeners = useRef(new Set<() => void>());
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const registry = useMemo<PortalRegistry>(() => ({
    set(id, node) {
      if (node === null) entries.current.delete(id);
      else entries.current.set(id, node);
      listeners.current.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.current.add(listener);
      return () => { listeners.current.delete(listener); };
    },
    snapshot() {
      return [...entries.current.entries()];
    },
    blurTarget,
  }), []);
  return <BottomSheetPortalContext.Provider value={registry}>
    <BlurTargetView ref={blurTarget} style={targetStyles.container}>
      {children}
    </BlurTargetView>
    <BottomSheetOutlet />
  </BottomSheetPortalContext.Provider>;
}

const targetStyles = StyleSheet.create({
  container: { flex: 1 },
});

/**
 * Renders active BottomSheets above the navigation stack in the same native window.
 */
export function BottomSheetOutlet() {
  const registry = useContext(BottomSheetPortalContext);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!registry) return;
    return registry.subscribe(() => setTick((value) => value + 1));
  }, [registry]);
  if (!registry) return null;
  const items = registry.snapshot();
  if (!items.length) return null;
  return <View pointerEvents="box-none" style={outletOverlayStyle}>
    {items.map(([id, node]) => <View key={id} pointerEvents="box-none" style={outletOverlayStyle}>{node}</View>)}
  </View>;
}

const outletStyles = StyleSheet.create({
  root: { zIndex: 1000, elevation: 24 },
});
const outletOverlayStyle = [StyleSheet.absoluteFill, outletStyles.root];

type Props = PropsWithChildren<{
  open: boolean;
  title: string;
  onClose: () => void;
  onEndReached?: () => void;
  dismissDisabled?: boolean;
  keyboardAvoiding?: boolean;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
  footer?: ReactNode;
}>;

export function BottomSheet({ open, title, onClose, onEndReached, dismissDisabled = false, keyboardAvoiding = false, returnFocusRef, footer, children }: Props) {
  const portal = useContext(BottomSheetPortalContext);
  const portalId = useId();
  const { theme } = useTheme();
  const r = useResponsive();
  const centeredModal = !r.isCompact;
  const { t } = usePreferences();
  const { top, bottom } = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const [height, setHeight] = useState(0);
  const [focused, setFocused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const visibility = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const heading = useRef<ComponentRef<typeof View>>(null);
  const sheetHeight = height || r.height;
  const styles = useStyles({ top, bottom, drag, visibility, sheetHeight, focused, dismissDisabled, centeredModal });

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (open && !mounted) {
      drag.setValue(0);
      setMounted(true);
      return;
    }
    if (!mounted || (open && !height)) return;

    function finishClose() {
      setMounted(false);
      if (returnFocusRef) requestAnimationFrame(() => focusElement(returnFocusRef.current));
    }

    if (reduceMotion || !height) {
      visibility.setValue(open ? 1 : 0);
      if (!open) finishClose();
      return;
    }

    const animation = Animated.timing(visibility, {
      toValue: open ? 1 : 0, duration: open ? 270 : 200,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true, isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished && !open) finishClose(); });
    return () => animation.stop();
  }, [drag, height, mounted, open, reduceMotion, returnFocusRef, visibility]);

  function requestClose() {
    if (open && !dismissDisabled) onClose();
  }

  useEffect(() => {
    if (!portal || !mounted) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open && !dismissDisabled) onClose();
      return true;
    });
    return () => subscription.remove();
  }, [portal, mounted, open, dismissDisabled, onClose]);

  useEffect(() => {
    if (portal && mounted) focusElement(heading.current);
  }, [portal, mounted]);

  function resetDrag() {
    if (reduceMotion) drag.setValue(0);
    else Animated.timing(drag, { toValue: 0, duration: 155, useNativeDriver: true, isInteraction: false }).start();
  }

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy, numberActiveTouches }) =>
      !centeredModal && open && !dismissDisabled && numberActiveTouches === 1 && dy >= 10 && dy > Math.abs(dx) * 1.4,
    onPanResponderMove: (_, { dy }) => { if (!reduceMotion) drag.setValue(Math.max(0, Math.min(dy, sheetHeight))); },
    onPanResponderRelease: (_, { dy, vy }) => {
      if (!dismissDisabled && shouldDismissSheet(dy, vy, sheetHeight)) requestClose();
      else resetDrag();
    },
    onPanResponderTerminate: resetDrag,
  });

  const panel = <Animated.View accessibilityViewIsModal role="dialog" accessibilityLabel={title}
    onLayout={event => {
      const next = Math.round(event.nativeEvent.layout.height);
      if (next > 0) setHeight((prev) => (Math.abs(prev - next) < 1 ? prev : next));
    }}
    style={styles.panel}>
    <View {...(centeredModal ? {} : pan.panHandlers)} style={styles.header}>
      {!centeredModal && <View aria-hidden style={styles.handle} />}
      <View style={styles.titleRow}>
        <View ref={heading} accessible accessibilityRole="header" accessibilityLabel={title} tabIndex={-1} style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('closeSheet')} disabled={dismissDisabled}
          accessibilityState={{ disabled: dismissDisabled }} onPress={requestClose}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={styles.closeButton}><Icon name="close" /></Pressable>
      </View>
    </View>
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      bounces={false}
      scrollEventThrottle={16}
      onScroll={onEndReached ? ({ nativeEvent }) => {
        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 64) {
          onEndReached();
        }
      } : undefined}
      contentContainerStyle={styles.content}
    >
      {children}
    </ScrollView>
    {!!footer && <View style={styles.footer}>{footer}</View>}
  </Animated.View>;

  const overlay = mounted ? (
    <View accessibilityViewIsModal style={styles.modal}>
      <BlurView
        blurTarget={portal?.blurTarget}
        blurMethod="dimezisBlurView"
        intensity={Platform.OS === 'android' ? 40 : 30}
        blurReductionFactor={3}
        tint={theme.isDark ? 'dark' : 'default'}
        pointerEvents="none"
        style={styles.blur}
      />
      <Animated.View pointerEvents="none" style={styles.scrim} />
      <Pressable accessible={false} importantForAccessibility="no" tabIndex={-1} disabled={dismissDisabled}
        onPress={requestClose} style={styles.dismiss} />
      {keyboardAvoiding
        ? <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.alignment}>{panel}</KeyboardAvoidingView>
        : <View pointerEvents="box-none" style={styles.alignment}>{panel}</View>}
    </View>
  ) : null;

  const wasMounted = useRef(false);
  useEffect(() => {
    if (!portal) return;
    if (mounted) {
      wasMounted.current = true;
      portal.set(portalId, overlay);
    } else if (wasMounted.current) {
      wasMounted.current = false;
      portal.set(portalId, null);
    }
  });

  useEffect(() => {
    if (!portal) return;
    return () => portal.set(portalId, null);
  }, [portal, portalId]);

  if (!mounted || portal) return null;

  return <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent
    onRequestClose={requestClose} onShow={() => focusElement(heading.current)}>
    {overlay}
  </Modal>;
}

function focusElement(element: ComponentRef<typeof View> | null) {
  if (!element) return;
  if (Platform.OS === 'web') element.focus();
  else {
    const node = findNodeHandle(element);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }
}

function useStyles({ top, bottom, drag, visibility, sheetHeight, focused, dismissDisabled, centeredModal }: {
  top: number;
  bottom: number;
  drag: Animated.Value;
  visibility: Animated.Value;
  sheetHeight: number;
  focused: boolean;
  dismissDisabled: boolean;
  centeredModal: boolean;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      header: {
        paddingHorizontal: r.ms(centeredModal ? 22 : 18),
        paddingTop: r.ms(centeredModal ? 18 : 10),
        paddingBottom: r.ms(8),
        gap: r.ms(7),
      },
      handle: {
        alignSelf: 'center', width: r.ms(42), height: r.ms(4), borderRadius: r.ms(3), backgroundColor: theme.colors.lavender,
      },
      heading: { flex: 1 },
      title: { ...buttonLabelTypography(r.fs(19)), fontWeight: '700', color: theme.colors.primary },
      content: { paddingHorizontal: r.ms(centeredModal ? 22 : 18), paddingBottom: r.ms(28), gap: r.ms(12) },
      footer: {
        paddingHorizontal: r.ms(centeredModal ? 22 : 18),
        paddingTop: r.ms(10),
        paddingBottom: r.ms(4),
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
      },
      alignment: {
        flex: 1,
        justifyContent: centeredModal ? 'center' : 'flex-end',
        alignItems: 'center',
        padding: centeredModal ? r.ms(24) : 0,
        paddingTop: centeredModal ? r.ms(24) : top + r.ms(16),
      },
    });
    return {
      ...sheet,
      titleRow: [theme.styles.row, theme.styles.alignItems.center, theme.styles.justifyContent.spaceBetween, theme.styles.g2],
      closeButton: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        width: 44, height: 44, borderRadius: 22, borderWidth: 1,
        borderColor: focused ? theme.colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? theme.colors.lavender : theme.colors.blush, opacity: dismissDisabled ? 0.45 : 1,
      }),
      modal: theme.styles.container.flex,
      dismiss: StyleSheet.absoluteFill,
      panel: centeredModal
        ? {
            width: '100%' as const,
            maxWidth: 540,
            maxHeight: Math.max(1, Math.min(r.height * 0.85, r.height - top - bottom - r.ms(32))),
            overflow: 'hidden' as const,
            backgroundColor: theme.colors.surface,
            borderRadius: r.ms(24),
            borderWidth: 1,
            borderColor: theme.colors.border,
            paddingBottom: r.ms(10),
            opacity: visibility,
            transform: [{ scale: visibility.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
          }
        : {
            width: '100%' as const,
            maxWidth: 640,
            maxHeight: '100%' as const,
            flexShrink: 1,
            overflow: 'hidden' as const,
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: r.ms(26),
            borderTopRightRadius: r.ms(26),
            paddingBottom: Math.max(bottom, r.ms(10)),
            transform: [{ translateY: Animated.add(drag, visibility.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] })) }],
          },
      scrim: [StyleSheet.absoluteFill, { backgroundColor: theme.colors.text, opacity: visibility.interpolate({
        inputRange: [0, 1], outputRange: [0, 0.1],
        }) }],
      blur: StyleSheet.absoluteFill,
    };
  }, [theme, r, top, bottom, drag, visibility, sheetHeight, focused, dismissDisabled]);
}
