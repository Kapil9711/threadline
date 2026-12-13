import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { usePreferences } from '../features/preferences/Provider';
import { BrandHeader, BrandMark } from '../ui/Brand';
import { Button } from '../ui/Controls';
import { Screen } from '../ui/Screen';

export default function NotFound() {
  const styles = useStyles();
  const router = useRouter();
  const { t } = usePreferences();
  return <Screen><View style={styles.content}><BrandMark /><BrandHeader title={t('pageMissing')} /><Button onPress={() => router.replace('/')}>{t('goHome')}</Button></View></Screen>;
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      content: { width: '100%', maxWidth: r.maxFormWidth, alignSelf: 'center' },
    });
    return {
      content: [theme.styles.g3, sheet.content],
    };
  }, [theme, r]);
}
