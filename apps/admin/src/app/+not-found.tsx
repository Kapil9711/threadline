import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { usePreferences } from '../features/preferences/Provider';
import { Button } from '../ui/Controls';
import { BrandHeader, BrandMark } from '../ui/Brand';
import { Screen } from '../ui/Screen';

export default function NotFound() {
  const router = useRouter();
  const { t } = usePreferences();
  return <Screen><View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', gap: 16 }}><BrandMark /><BrandHeader title={t('pageMissing')} /><Button onPress={() => router.replace('/')}>{t('goHome')}</Button></View></Screen>;
}
