import { useEffect, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent, PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { type DockNavItem, expandActiveDockTab, isActiveTab } from '../features/navigation/shop-navigation';
import { usePreferences } from '../features/preferences/Provider';
import { buttonLabelTypography } from './button-typography';
import { Icon } from './Icon';

type DockProps = {
  tabs: readonly DockNavItem[];
  pathname: string;
  reduceMotion: boolean;
  onNavigate: (route: DockNavItem['route']) => void;
};

export function BottomDock({ tabs, pathname, reduceMotion, onNavigate }: DockProps) {
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const expanded = expandActiveDockTab(r.width, fontScale);
  const dockPadding = r.ms(4);
  const dockGap = r.ms(3);
  const styles = useStyles({ dockPadding, dockGap });
  const [dockWidth, setDockWidth] = useState(0);

  const activeFlags = tabs.map((tab) => isActiveTab(pathname, tab));
  const totalWeight = activeFlags.reduce((sum, active) => sum + (active && expanded ? 1.75 : 1), 0);
  const availableWidth = Math.max(0, dockWidth - dockPadding * 2 - dockGap * Math.max(0, tabs.length - 1));

  function handleLayout(event: LayoutChangeEvent) {
    const nextWidth = event.nativeEvent.layout.width;
    if (Math.abs(nextWidth - dockWidth) > 0.5) {
      setDockWidth(nextWidth);
    }
  }

  return (
    <View accessibilityRole="tablist" onLayout={handleLayout} style={styles.dock}>
      {tabs.map((tab, index) => {
        const selected = activeFlags[index];
        const weight = selected && expanded ? 1.75 : 1;
        const targetWidth = availableWidth > 0 && totalWeight > 0 ? (availableWidth * weight) / totalWeight : 0;
        return (
          <DockTab
            key={tab.route}
            tab={tab}
            selected={selected}
            expanded={expanded}
            targetWidth={targetWidth}
            reduceMotion={reduceMotion}
            onPress={() => onNavigate(tab.route)}
          />
        );
      })}
    </View>
  );
}

function DockTab({ tab, selected, expanded, targetWidth, reduceMotion, onPress }: {
  tab: DockNavItem;
  selected: boolean;
  expanded: boolean;
  targetWidth: number;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const r = useResponsive();
  const { t } = usePreferences();
  const [focused, setFocused] = useState(false);
  const selection = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const widthAnim = useRef(new Animated.Value(targetWidth)).current;
  const hasMeasured = useRef(targetWidth > 0);
  const styles = useDockTabStyles({ expanded, selection, widthAnim, hasWidth: targetWidth > 0, focused, selected });
  const label = tab.labelKey ? t(tab.labelKey) : (tab.label ?? '');

  useEffect(() => {
    const target = selected ? 1 : 0;
    if (reduceMotion) {
      selection.setValue(target);
      return;
    }
    const animation = Animated.timing(selection, {
      toValue: target,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, selected, selection]);

  useEffect(() => {
    if (targetWidth <= 0) return;
    if (reduceMotion || !hasMeasured.current) {
      hasMeasured.current = true;
      widthAnim.setValue(targetWidth);
      return;
    }
    const animation = Animated.timing(widthAnim, {
      toValue: targetWidth,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, targetWidth, widthAnim]);

  return (
    <Animated.View style={styles.tab}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        onPress={onPress}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.pressable}
      >
        <Animated.View pointerEvents="none" style={styles.selection} />
        <View pointerEvents="none" style={styles.content}>
          <View aria-hidden style={styles.icon}>
            <Animated.View style={styles.idleIcon}>
              <Icon name={tab.icon} size={r.ms(18)} tint={theme.colors.accent} />
            </Animated.View>
            <Animated.View style={styles.selectedIcon}>
              <Icon name={tab.icon} size={r.ms(18)} tint={theme.colors.primary} />
            </Animated.View>
          </View>
          <View style={styles.labelBox}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.label}>
              {label}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function useDockTabStyles({ expanded, selection, widthAnim, hasWidth, focused, selected }: {
  expanded: boolean;
  selection: Animated.Value;
  widthAnim: Animated.Value;
  hasWidth: boolean;
  focused: boolean;
  selected: boolean;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const wideSelection = selected && expanded;
    const inputRange = [0, 1];
    const idleOpacity = selection.interpolate({ inputRange, outputRange: [1, 0] });
    const pillScale = selection.interpolate({ inputRange, outputRange: [0.92, 1] });

    const sheet = StyleSheet.create({
      tabFallback: {
        flexGrow: wideSelection ? 1.75 : 1,
        flexBasis: 0,
        minWidth: 0,
      },
      content: {
        flex: 1,
        flexDirection: wideSelection ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(wideSelection ? 5 : 2),
        paddingVertical: r.ms(3),
        paddingHorizontal: r.ms(4),
      },
      icon: {
        alignItems: 'center',
        justifyContent: 'center',
        width: r.ms(22),
        height: r.ms(20),
      },
      labelBox: {
        flexShrink: 1,
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
      },
      label: {
        ...buttonLabelTypography(r.fs(11)),
        fontWeight: selected ? ('700' as const) : ('600' as const),
        color: selected ? theme.colors.primary : theme.colors.white,
        textAlign: 'center',
      },
    });

    return {
      tab: hasWidth ? { width: widthAnim, minWidth: 0 } : sheet.tabFallback,
      content: sheet.content,
      icon: sheet.icon,
      labelBox: sheet.labelBox,
      label: sheet.label,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        flex: 1,
        minHeight: 46,
        borderRadius: r.ms(17),
        borderWidth: 1,
        borderColor: focused ? theme.colors.lavender : 'transparent',
        backgroundColor: pressed && !selected ? theme.colors.blush + '24' : 'transparent',
        opacity: pressed && selected ? 0.87 : 1,
      }),
      selection: [
        StyleSheet.absoluteFill,
        {
          opacity: selection,
          transform: [{ scale: pillScale }],
          backgroundColor: theme.colors.surface,
          borderRadius: r.ms(19),
        },
      ],
      idleIcon: [
        StyleSheet.absoluteFill,
        theme.styles.alignItems.center,
        theme.styles.justifyContent.center,
        { opacity: idleOpacity },
      ],
      selectedIcon: [
        StyleSheet.absoluteFill,
        theme.styles.alignItems.center,
        theme.styles.justifyContent.center,
        { opacity: selection },
      ],
    };
  }, [theme, r, expanded, selection, widthAnim, hasWidth, focused, selected]);
}

function useStyles({ dockPadding, dockGap }: { dockPadding: number; dockGap: number }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    dock: {
      flexDirection: 'row',
      gap: dockGap,
      padding: dockPadding,
      marginHorizontal: r.ms(r.width < 380 ? 10 : 14),
      marginTop: r.ms(4),
      marginBottom: r.ms(6),
      borderRadius: r.ms(22),
      backgroundColor: theme.colors.brandBackdrop,
      borderWidth: 1,
      borderColor: theme.colors.lavender + '44',
      boxShadow: '0px 9px 22px ' + theme.colors.brandBackdrop + '38',
    },
  }), [theme, r, dockPadding, dockGap]);
}
