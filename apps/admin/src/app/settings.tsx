import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { usePreferences } from '../features/preferences/Provider';
import { Button, LanguageSwitch, PreferenceError } from '../ui/Controls';
import { BrandHeader, BrandMark } from '../ui/Brand';
import { Screen } from '../ui/Screen';
import { useResponsive,useTheme } from 'react-native-fluid-styles';
import { color } from '../ui/theme';

export default function Settings() {
  const router = useRouter();
  const responsive=useResponsive();
  const {theme}=useTheme();
  const { ready, t } = usePreferences();

  return (
    <Screen>
      <View style={[styles.content,{maxWidth:responsive.maxFormWidth,gap:responsive.tokens.spacing.md}]}>
        <BrandMark />
        <BrandHeader title={t('settings')} subtitle={t('settingsHelp')} />
        <View style={[styles.card,{backgroundColor:theme.colors.surface,borderColor:theme.colors.border,padding:responsive.tokens.card.padding,borderRadius:responsive.tokens.card.radius,gap:responsive.tokens.spacing.sm}]}>
          <Text accessibilityRole="header" style={[styles.label,{color:theme.colors.text,fontSize:responsive.tokens.font.md}]}>{t('language')}</Text>
          {ready ? <LanguageSwitch /> : <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={styles.skeleton} />}
        </View>
        <PreferenceError />
        <Button kind="secondary" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>{t('done')}</Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 540, alignSelf: 'center', gap: 14 },
  card: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, padding: 16, borderRadius: 14, gap: 10 },
  label: { color: color.ink, fontSize: 16, fontWeight: '600' },
  skeleton: { width: 160, height: 48, borderRadius: 12, backgroundColor: color.rose },
});
