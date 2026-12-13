import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useResponsive, useTheme } from "react-native-fluid-styles";
import { BrandMark } from "../../ui/Brand";
import { Button, LanguageSwitch, PreferenceError } from "../../ui/Controls";
import { Copy, Heading, Screen } from "../../ui/Screen";
import { usePreferences } from "../preferences/Provider";
import { Artwork } from "./Artwork";
import { advanceWelcome, welcomeSteps } from "./steps";

export function Welcome() {
  const { t, finishWelcome } = usePreferences();
  const [step, setStep] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const wide = !r.isCompact && fontScale < 1.4;
  const styles = useStyles({ opacity, wide, step });
  const page = welcomeSteps[step];
  const following = advanceWelcome(step);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduceMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  function changeStep(value: number) {
    setStep(value);
    if (reduceMotion) return;
    opacity.setValue(0.32);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  return (
    <Screen centered={wide} edgeToEdge={!wide}>
      {!wide && (
        <View style={styles.masthead}>
          <BrandMark symbol />
          {following !== null && (
            <Button kind="quiet" onPress={finishWelcome}>
              {t("skip")}
            </Button>
          )}
        </View>
      )}
      <Animated.View style={styles.layout}>
        <View aria-hidden style={styles.artwork}>
          <Artwork step={step} />
        </View>
        <View style={styles.body}>
          {wide && <BrandMark symbol />}
          <LanguageSwitch />
          <View
            accessible
            accessibilityLabel={t("progress", {
              current: step + 1,
              total: welcomeSteps.length,
            })}
            accessibilityLiveRegion="polite"
            style={styles.progress}
          >
            {welcomeSteps.map((item, index) => (
              <View
                key={item.title}
                aria-hidden
                style={styles.progressMarker(index)}
              />
            ))}
          </View>
          <Heading>{t(page.title)}</Heading>
          <Copy>{t(page.body)}</Copy>
          <PreferenceError />
          <Button
            onPress={
              following === null ? finishWelcome : () => changeStep(following)
            }
          >
            {t(following === null ? "start" : "next")}
          </Button>
          {step > 0 && (
            <Button
              kind="quiet"
              style={styles.quietAction}
              onPress={() => changeStep(step - 1)}
            >
              {t("back")}
            </Button>
          )}
          {wide && following !== null && (
            <Button
              kind="quiet"
              style={styles.quietAction}
              onPress={finishWelcome}
            >
              {t("skip")}
            </Button>
          )}
        </View>
      </Animated.View>
    </Screen>
  );
}

function useStyles({
  opacity,
  wide,
  step,
}: {
  opacity: Animated.Value;
  wide: boolean;
  step: number;
}) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      masthead: { minHeight: r.mvs(64), paddingHorizontal: r.ms(16) },
      artwork: {
        flex: wide ? 0.46 : undefined,
        minHeight: wide ? r.mvs(420) : undefined,
        height: wide ? undefined : r.mvs(270),
        overflow: "hidden",
        backgroundColor: theme.colors.brandBackdrop,
      },
      body: {
        flex: wide ? 0.54 : undefined,
        gap: r.ms(14),
        padding: r.ms(wide ? 30 : 20),
        justifyContent: wide ? "center" : undefined,
        borderTopLeftRadius: wide ? 0 : r.ms(20),
        borderTopRightRadius: wide ? 0 : r.ms(20),
        backgroundColor: theme.colors.surface,
      },
      progress: { marginTop: r.ms(wide ? 16 : 4) },
      quietAction: { alignSelf: "flex-start" },
    });
    return {
      masthead: [
        theme.styles.row,
        theme.styles.alignItems.center,
        theme.styles.justifyContent.spaceBetween,
        sheet.masthead,
      ],
      artwork: sheet.artwork,
      body: sheet.body,
      progress: [theme.styles.row, theme.styles.g1, sheet.progress],
      progressMarker: (index: number) => ({
        width: r.ms(index === step ? 25 : 9),
        height: r.ms(6),
        borderRadius: r.ms(4),
        backgroundColor:
          index === step ? theme.colors.primary : theme.colors.lavender,
      }),
      quietAction: sheet.quietAction,
      layout: {
        opacity,
        flexDirection: wide ? ("row" as const) : ("column" as const),
        flexGrow: wide ? 0 : 1,
        width: "100%" as const,
        maxWidth: wide ? 960 : undefined,
        alignSelf: "center" as const,
        borderRadius: wide ? r.ms(24) : 0,
        overflow: wide ? ("hidden" as const) : ("visible" as const),
        borderWidth: wide ? 1 : 0,
        borderColor: theme.colors.border,
        backgroundColor: wide ? theme.colors.surface : undefined,
      },
    };
  }, [theme, r, opacity, wide, step]);
}
