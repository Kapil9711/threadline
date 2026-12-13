import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { LoadingRows } from '../../ui/ApiState';
import { studioPhotos } from '../../ui/Brand';
import { Button, LanguageSwitch, PreferenceError } from '../../ui/Controls';
import { Screen } from '../../ui/Screen';
import { Panel, ShopScreen } from '../../ui/Shop';
import { ShopPageBanner, ShopTopBar } from '../../ui/ShopHeader';
import { useSignOut } from '../auth/queries';
import { useSession } from '../auth/use-session';
import { usePreferences } from './Provider';

export function SettingsScreen({ inPager = false }: { inPager?: boolean }) {
  const styles = useStyles();
  const router = useRouter();
  const r = useResponsive();
  const { ready, t } = usePreferences();
  const { session } = useSession();
  const signOut = useSignOut();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(session ? (session.account.role === 'admin' ? '/dashboard' : '/orders') : '/');
  };

  const photo = <Image source={studioPhotos.customers} accessible={false} resizeMode="cover"
    style={styles.artwork} />;

  const body = (
    <View style={styles.layout}>
      <View style={styles.mainColumn}>
        <Panel>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('language')}</Text>
          {ready ? <LanguageSwitch /> : <LoadingRows count={1} />}
        </Panel>
        {session?.account.role === 'admin' && <Panel>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('accessManagement')}</Text>
          <View style={styles.actions}>
            <Button kind="secondary" icon="store" onPress={() => router.push('/clients')}>{t('clients')}</Button>
            <Button kind="secondary" icon="settings" onPress={() => router.push('/roles')}>{t('roles')}</Button>
            <Button kind="secondary" icon="overview" onPress={() => router.push('/features')}>{t('features')}</Button>
          </View>
        </Panel>}
        <PreferenceError />
        {!r.isExpanded && photo}
        <View style={styles.actions}>
          <Button onPress={goBack}>{session ? t('backToShop') : t('done')}</Button>
          {session && <Button kind="quiet" icon="signOut" onPress={signOut}>{t('signOut')}</Button>}
        </View>
      </View>
      {r.isExpanded && photo}
    </View>
  );

  if (inPager) {
    return (
      <ShopScreen title={t('settings')} subtitle={t('settingsHelp')} allowWithoutClient>
        {body}
      </ShopScreen>
    );
  }

  return (
    <Screen
      centered={false}
      edgeToEdge
      safeEdges={['left', 'right', 'bottom']}
      header={<ShopTopBar variant="back" photo="customers" onBack={goBack} />}
    >
      <StatusBar style="light" />
      <ShopPageBanner title={t('settings')} subtitle={t('settingsHelp')} photo="customers" />
      <View style={styles.standaloneBody}>{body}</View>
    </Screen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      artwork: {
        width: r.isExpanded ? '38%' : '100%',
        height: r.isExpanded ? r.mvs(380) : r.mvs(r.isCompact ? 190 : 250),
        borderRadius: r.ms(16),
      },
      layout: {
        flexDirection: r.isExpanded ? 'row' : 'column',
        alignItems: r.isExpanded ? 'flex-start' : 'stretch',
        gap: r.ms(r.isExpanded ? 20 : 12),
        width: '100%',
      },
      mainColumn: {
        flex: r.isExpanded ? 1 : undefined,
        minWidth: 0,
        gap: r.ms(12),
        width: '100%',
      },
      standaloneBody: {
        width: '100%',
        maxWidth: !r.isCompact ? 1120 : undefined,
        alignSelf: 'center',
        paddingHorizontal: r.ms(r.isCompact ? 12 : 20),
        paddingTop: r.ms(12),
        paddingBottom: r.ms(22),
      },
      actions: { flexWrap: 'wrap', alignItems: 'center' },
    });
    return {
      artwork: sheet.artwork,
      layout: sheet.layout,
      mainColumn: sheet.mainColumn,
      standaloneBody: sheet.standaloneBody,
      sectionTitle: [theme.styles.Text, theme.styles.text.strong],
      actions: [theme.styles.row, theme.styles.g2, sheet.actions],
    };
  }, [theme, r]);
}
