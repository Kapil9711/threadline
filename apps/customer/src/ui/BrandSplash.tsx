import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { displayFont } from './theme';

const splashMark = require('../../assets/branding/splash-mark.png');

type Props = {
  ready: boolean;
  onLayoutReady?: () => void;
};

/**
 * Branded animated Sunrise Tailors splash overlay bridging native splash to hydrated app state.
 */
export function BrandSplash({ ready, onLayoutReady }: Props) {
  const [visible, setVisible] = useState(true);
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const styles = useStyles({ opacity, scale });

  useEffect(() => {
    if (!ready) return;
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1.04,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start(({ finished }) => {
      if (finished) setVisible(false);
    });
    return () => anim.stop();
  }, [ready, opacity, scale]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents={ready ? 'none' : 'auto'}
      onLayout={onLayoutReady}
      style={styles.overlay}
    >
      <View style={styles.center}>
        <Image source={splashMark} style={styles.mark} resizeMode="contain" />
        <Text style={styles.title}>Sunrise Tailors</Text>
        <Text style={styles.tagline}>BESPOKE TAILORING & ORDER TRACKING</Text>
      </View>
    </Animated.View>
  );
}

function useStyles({ opacity, scale }: { opacity: Animated.Value; scale: Animated.Value }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      overlay: {
        zIndex: 2000,
        backgroundColor: theme.colors.brandBackdrop,
        alignItems: 'center',
        justifyContent: 'center',
        padding: r.ms(24),
      },
      center: {
        alignItems: 'center',
        gap: r.ms(10),
      },
      mark: {
        width: r.ms(120),
        height: r.ms(120),
        marginBottom: r.ms(6),
      },
      title: {
        fontFamily: displayFont,
        fontSize: r.fs(30),
        fontWeight: '700',
        color: '#FFFDF9',
        letterSpacing: 0.4,
      },
      tagline: {
        fontSize: r.fs(11),
        fontWeight: '700',
        letterSpacing: 1.8,
        color: theme.colors.lavender,
        textAlign: 'center',
      },
    });
    return {
      overlay: [StyleSheet.absoluteFill, sheet.overlay, { opacity, transform: [{ scale }] }],
      center: sheet.center,
      mark: sheet.mark,
      title: sheet.title,
      tagline: sheet.tagline,
    };
  }, [theme, r, opacity, scale]);
}
