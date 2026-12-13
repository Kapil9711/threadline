import { useEffect, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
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
  const styles = useStyles();
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const expanded = expandActiveDockTab(r.width, fontScale);

  return <View accessibilityRole="tablist" style={styles.dock}>
    {tabs.map(tab => <DockTab key={tab.route} tab={tab} selected={isActiveTab(pathname, tab)}
      expanded={expanded} reduceMotion={reduceMotion} onPress={() => onNavigate(tab.route)} />)}
  </View>;
}

function DockTab({ tab, selected, expanded, reduceMotion, onPress }: {
  tab: DockNavItem;
  selected: boolean;
  expanded: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const r = useResponsive();
  const { t } = usePreferences();
  const [focused, setFocused] = useState(false);
  const selection = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const styles = useDockTabStyles({ expanded, selection, focused, selected });
  const label = tab.labelKey ? t(tab.labelKey) : (tab.label ?? '');

  useEffect(() => {
    const target = selected ? 1 : 0;
    if (reduceMotion) {
      selection.setValue(target);
      return;
    }
    const animation = Animated.timing(selection, {
      toValue: target, duration: 245, easing: Easing.out(Easing.cubic),
      isInteraction: false, useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, selected, selection]);

  return <Animated.View style={styles.tab}>
    <Pressable accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label}
      onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={styles.pressable}>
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
        <Animated.Text style={styles.label}>{label}</Animated.Text>
      </View>
    </Pressable>
  </Animated.View>;
}

function useDockTabStyles({ expanded, selection, focused, selected }: {
  expanded: boolean;
  selection: Animated.Value;
  focused: boolean;
  selected: boolean;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const wideSelection = selected && expanded;
    const inputRange = [0, 1];
    const idleIconOpacity = selection.interpolate({ inputRange, outputRange: [1, 0] });
    const labelColor = selection.interpolate({ inputRange, outputRange: [theme.colors.white, theme.colors.primary] });
    const sheet = StyleSheet.create({
      content: {
        flex: 1, flexDirection: wideSelection ? 'row' : 'column', alignItems: 'center',
        justifyContent: 'center', gap: r.ms(wideSelection ? 5 : 2), paddingVertical: r.ms(3), paddingHorizontal: r.ms(4),
      },
      icon: { alignItems: 'center', justifyContent: 'center', width: r.ms(24), height: r.ms(20) },
    });
    return {
      ...sheet,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        flex: 1, minHeight: 46, borderRadius: r.ms(17), borderWidth: 1,
        borderColor: focused ? theme.colors.lavender : 'transparent',
        backgroundColor: pressed && !selected ? theme.colors.blush + '24' : 'transparent',
        opacity: pressed && selected ? 0.87 : 1,
      }),
      tab: {
        flexGrow: expanded ? selection.interpolate({ inputRange, outputRange: [1, 1.75] }) : 1,
        flexBasis: 0, minWidth: 0,
      },
      selection: [StyleSheet.absoluteFill, {
        opacity: selection, backgroundColor: theme.colors.surface, borderRadius: r.ms(19),
        }],
      idleIcon: [StyleSheet.absoluteFill, theme.styles.alignItems.center, theme.styles.justifyContent.center, { opacity: idleIconOpacity }],
      selectedIcon: [StyleSheet.absoluteFill, theme.styles.alignItems.center, theme.styles.justifyContent.center, { opacity: selection }],
      label: {
        color: labelColor, ...buttonLabelTypography(r.fs(11)), fontWeight: '600' as const, textAlign: 'center' as const, flexShrink: 1,
      },
    };
  }, [theme, r, expanded, selection, focused, selected]);
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    dock: {
      flexDirection: 'row',
      gap: r.ms(3),
      padding: r.ms(4),
      marginHorizontal: r.ms(r.width < 380 ? 10 : 14),
      marginTop: r.ms(4),
      marginBottom: r.ms(6),
      borderRadius: r.ms(22),
      backgroundColor: theme.colors.brandBackdrop,
      borderWidth: 1,
      borderColor: theme.colors.lavender + '44',
      boxShadow: '0px 9px 22px ' + theme.colors.brandBackdrop + '38',
    },
  }), [theme, r]);
}
