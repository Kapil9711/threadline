import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, PanResponder, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useResponsive } from 'react-native-fluid-styles';
import { completedSwipe, isDrawerSwipeStart, isHorizontalSwipe, pagerDragPosition, pagerSwipeIndex } from '../features/navigation/shop-navigation';

export type PagerPage = { key: string; content: ReactNode };

export function SwipePager({ pages, index, onSelect, onOpenDrawer, onDrawerDrag, onDrawerCancel, reduceMotion, instant = false }: {
  pages: readonly PagerPage[];
  index: number;
  onSelect: (index: number) => void;
  onOpenDrawer: () => void;
  onDrawerDrag?: (dx: number) => void;
  onDrawerCancel?: () => void;
  reduceMotion: boolean;
  instant?: boolean;
}) {
  const r = useResponsive();
  const [width, setWidth] = useState(0);
  const position = useRef(new Animated.Value(index)).current;
  const styles = useStyles({ width, pageCount: pages.length, position });
  const touchStart = useRef(0);
  const drawerGesture = useRef(false);
  const edgeWidth = r.ms(44);

  useEffect(() => {
    if (reduceMotion || instant) {
      position.setValue(index);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: index, duration: 245, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [index, position, reduceMotion, instant]);

  function reset() {
    if (reduceMotion) position.setValue(index);
    else Animated.timing(position, {
      toValue: index, duration: 165, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
    }).start();
  }

  const pan = PanResponder.create({
    onStartShouldSetPanResponderCapture: event => {
      touchStart.current = event.nativeEvent.pageX;
      drawerGesture.current = false;
      return false;
    },
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      if (!width || Keyboard.isVisible() || gesture.numberActiveTouches !== 1 || !isHorizontalSwipe(gesture.dx, gesture.dy)) return false;
      const focused = Platform.OS === 'web' ? TextInput.State.currentlyFocusedField?.() : TextInput.State.currentlyFocusedInput?.();
      if (focused) return false;
      drawerGesture.current = isDrawerSwipeStart(touchStart.current, edgeWidth, gesture.dx) || (index === 0 && gesture.dx > 0);
      return drawerGesture.current || pages.length > 1;
    },
    onPanResponderGrant: () => position.stopAnimation(),
    onPanResponderMove: (_, { moveX }) => {
      if (drawerGesture.current) {
        onDrawerDrag?.(Math.max(0, moveX - touchStart.current));
        return;
      }
      if (width > 0) {
        position.setValue(pagerDragPosition(index, moveX - touchStart.current, width, pages.length));
      }
    },
    onPanResponderRelease: (_, gesture) => {
      const swipe = { ...gesture, dx: gesture.moveX - touchStart.current };
      if (drawerGesture.current) {
        reset();
        if (swipe.dx > 0 && (completedSwipe(swipe) || swipe.dx >= width * 0.28)) onOpenDrawer();
        else onDrawerCancel?.();
        return;
      }
      const next = pagerSwipeIndex(index, pages.length, swipe, width);
      if (next === index) reset();
      else onSelect(next);
    },
    onPanResponderTerminate: () => {
      if (drawerGesture.current) onDrawerCancel?.();
      reset();
    },
  });

  return <View style={styles.viewport} onLayout={event => setWidth(event.nativeEvent.layout.width)} {...pan.panHandlers}>
    {width > 0 && <Animated.View style={styles.track}>
      {pages.map((page, pageIndex) => <PagerScene key={page.key} width={width} active={pageIndex === index}>
        {page.content}
      </PagerScene>)}
    </Animated.View>}
  </View>;
}

function PagerScene({ width, active, children }: { width: number; active: boolean; children: ReactNode }) {
  const styles = usePagerSceneStyles({ width });
  const view = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    if (Platform.OS === 'web' && view.current) {
      (view.current as unknown as HTMLElement).inert = !active;
    }
  }, [active]);
  return <View ref={view} accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    aria-hidden={!active} pointerEvents={active ? 'auto' : 'none'} style={styles.scene}>
    {children}
  </View>;
}

function usePagerSceneStyles({ width }: { width: number }) {
  return useMemo(() => StyleSheet.create({
    scene: { width, height: '100%', overflow: 'hidden' },
  }), [width]);
}

function useStyles({ width, pageCount, position }: { width: number; pageCount: number; position: Animated.Value }) {
  return useMemo(() => {
    const sheet = StyleSheet.create({
      viewport: { flex: 1, overflow: 'hidden' },
    });
    return {
      ...sheet,
      track: {
        flexDirection: 'row' as const, flex: 1, width: width * pageCount,
        transform: [{ translateX: Animated.multiply(position, -width) }],
      },
    };
  }, [width, pageCount, position]);
}
