import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BrandMark } from '../../ui/Brand';
import { Button, LanguageSwitch, PreferenceError } from '../../ui/Controls';
import { Copy, Heading, Screen } from '../../ui/Screen';
import { color } from '../../ui/theme';
import { usePreferences } from '../preferences/Provider';
import { Artwork } from './Artwork';
import { advanceWelcome, welcomeSteps } from './steps';

export function Welcome() {
  const { t, finishWelcome } = usePreferences();
  const [step, setStep] = useState(0);
  const responsive = useResponsive();
  const { theme } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 650 && fontScale < 1.4;
  const fluid = StyleSheet.create({
    shell:{maxWidth:responsive.maxContentWidth,gap:responsive.tokens.spacing.lg},
    artwork:{borderRadius:responsive.tokens.radius.xl,backgroundColor:theme.colors.primary},
    panel:{gap:responsive.tokens.spacing.md,padding:responsive.tokens.card.padding,borderRadius:responsive.tokens.card.radius,backgroundColor:theme.colors.surface,borderColor:theme.colors.border},
    dot:{backgroundColor:theme.colors.accent},activeDot:{backgroundColor:theme.colors.primary},
    progressText:{fontSize:responsive.tokens.font.xs,color:theme.colors.textMuted},
  });
  const router = useRouter();
  const page = welcomeSteps[step];

  function next() {
    const following = advanceWelcome(step);
    if (following === null) finishWelcome();
    else setStep(following);
  }

  return (
    <Screen>
      <View style={[styles.shell, fluid.shell, wide && styles.wide]}>
        <View style={[styles.artwork, fluid.artwork, wide && styles.artworkWide]} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Artwork step={step} />
        </View>
        <View style={[styles.panel, fluid.panel]}>
          <View style={styles.top}>
            <BrandMark />
            <Button kind="quiet" onPress={() => router.push('/settings')}>{t('settings')}</Button>
          </View>
          <LanguageSwitch />
          <View style={styles.progress}>
            {welcomeSteps.map((item, index) => <View key={item.title} style={[styles.dot, fluid.dot, index === step && styles.activeDot, index === step && fluid.activeDot]} />)}
            <Text accessibilityLiveRegion="polite" style={[styles.progressText,fluid.progressText]}>
              {t('progress', { current: step + 1, total: welcomeSteps.length })}
            </Text>
          </View>
          <Heading>{t(page.title)}</Heading>
          <Copy>{t(page.body)}</Copy>
          <PreferenceError />
          <Button onPress={next}>{t(step === welcomeSteps.length - 1 ? 'start' : 'next')}</Button>
          <View style={styles.footer}>
            {step > 0 && <Button kind="quiet" onPress={() => setStep(step - 1)}>{t('back')}</Button>}
            {step < welcomeSteps.length - 1 && <Button kind="quiet" onPress={finishWelcome}>{t('skip')}</Button>}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  shell: { width: '100%', maxWidth: 1060, alignSelf: 'center', gap: 20 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  artwork: { height: 230, borderRadius: 20, overflow: 'hidden', backgroundColor: color.plum },
  artworkWide: { flex: 1, height: 510 },
  panel: { flex: 1, gap: 14, padding: 18, borderRadius: 22, backgroundColor: color.surface, borderColor: color.line, borderWidth: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  progress: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  dot: { width: 8, height: 6, borderRadius: 5, backgroundColor: color.lilac },
  activeDot: { width: 25, backgroundColor: color.plum },
  progressText: { marginStart: 6, fontSize: 12, color: color.muted },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
});
