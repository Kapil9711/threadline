import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { LoadingRows } from '../../ui/ApiState';
import { Button, LanguageSwitch, PreferenceError } from '../../ui/Controls';
import { Icon, type IconName } from '../../ui/Icon';
import { Screen } from '../../ui/Screen';
import { Panel, ShopScreen } from '../../ui/Shop';
import { ShopPageBanner, ShopTopBar } from '../../ui/ShopHeader';
import { useSignOut } from '../auth/queries';
import { useSession } from '../auth/use-session';
import { usePreferences } from './Provider';

/**
 * Clean settings screen with account summary, language & theme toggles,
 * admin access management rows, and sign-out action.
 */
export function SettingsScreen({ inPager = false }: { inPager?: boolean }) {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { ready, t, themeMode, setThemeMode } = usePreferences();
  const { session } = useSession();
  const signOut = useSignOut();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(session ? (session.account.role === 'admin' ? '/dashboard' : '/orders') : '/');
  };

  const accessLinks: { icon: IconName; label: string; route: '/clients' | '/roles' | '/features' }[] = [
    { icon: 'store', label: t('clients'), route: '/clients' },
    { icon: 'settings', label: t('roles'), route: '/roles' },
    { icon: 'overview', label: t('features'), route: '/features' },
  ];

  const body = (
    <View style={styles.mainColumn}>
      {session && (
        <Panel style={styles.accountCard}>
          <View style={styles.accountAvatar}>
            <Icon name="store" size={20} tint={theme.colors.primary} />
          </View>
          <View style={styles.accountCopy}>
            <Text numberOfLines={1} style={styles.accountEmail}>{session.account.email}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>
                {session.account.rbacRoleName ?? (session.account.role === 'admin' ? t('admin') : t('client'))}
              </Text>
            </View>
          </View>
        </Panel>
      )}

      <Panel style={styles.sectionCard}>
        <View style={styles.sectionBlock}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('language')}</Text>
          {ready ? <LanguageSwitch /> : <LoadingRows count={1} />}
        </View>

        <View style={styles.divider} />

        <View style={styles.sectionBlock}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('appearance')}</Text>
          <View style={styles.segmentRow}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: themeMode === 'light' }}
              onPress={() => setThemeMode('light')}
              style={styles.segmentButton(themeMode === 'light')}
            >
              {themeMode === 'light' && (
                <Icon name="check" size={15} tint={theme.isDark ? '#211820' : theme.colors.white} />
              )}
              <Text style={styles.segmentText(themeMode === 'light')}>{t('lightMode')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: themeMode === 'dark' }}
              onPress={() => setThemeMode('dark')}
              style={styles.segmentButton(themeMode === 'dark')}
            >
              {themeMode === 'dark' && (
                <Icon name="check" size={15} tint={theme.isDark ? '#211820' : theme.colors.white} />
              )}
              <Text style={styles.segmentText(themeMode === 'dark')}>{t('darkMode')}</Text>
            </Pressable>
          </View>
        </View>
      </Panel>

      {session?.account.role === 'admin' && (
        <Panel style={styles.listCard}>
          <Text accessibilityRole="header" style={styles.listHeading}>{t('accessManagement')}</Text>
          {accessLinks.map((item, index) => (
            <View key={item.route}>
              {index > 0 && <View style={styles.rowDivider} />}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(item.route)}
                style={styles.listRow}
              >
                <View style={styles.rowLeft}>
                  <View style={styles.rowIcon}>
                    <Icon name={item.icon} size={17} tint={theme.colors.primary} />
                  </View>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                </View>
                <Icon name="chevronRight" size={16} tint={theme.colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </Panel>
      )}

      <PreferenceError />

      <View style={styles.footerActions}>
        {session ? (
          <Button kind="danger" icon="signOut" onPress={signOut}>{t('signOut')}</Button>
        ) : (
          <Button icon="check" onPress={goBack}>{t('done')}</Button>
        )}
      </View>
    </View>
  );

  if (inPager || session) {
    return (
      <ShopScreen
        title={t('settings')}
        subtitle={t('settingsHelp')}
        allowWithoutClient
        onBack={inPager ? undefined : goBack}
      >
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
      mainColumn: {
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
        gap: r.ms(14),
      },
      standaloneBody: {
        width: '100%',
        maxWidth: !r.isCompact ? 1120 : undefined,
        alignSelf: 'center',
        paddingHorizontal: r.ms(r.isCompact ? 12 : 20),
        paddingTop: r.ms(14),
        paddingBottom: r.ms(26),
      },
      accountCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
      },
      accountAvatar: {
        width: r.ms(44),
        height: r.ms(44),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      accountCopy: { flex: 1, minWidth: 0, gap: r.ms(4) },
      accountEmail: { fontSize: r.fs(14.5), fontWeight: '700', color: theme.colors.text },
      roleBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(2),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.blush,
      },
      roleBadgeText: { fontSize: r.fs(11), fontWeight: '700', color: theme.colors.primary },
      sectionCard: { gap: r.ms(14) },
      sectionBlock: { gap: r.ms(10) },
      sectionTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      divider: { height: 1, backgroundColor: theme.colors.border },
      segmentRow: { flexDirection: 'row', gap: r.ms(10) },
      segmentBase: {
        flex: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(6),
        borderRadius: r.ms(12),
        borderWidth: 1,
        paddingHorizontal: r.ms(12),
      },
      listCard: { paddingVertical: r.ms(12), gap: r.ms(4) },
      listHeading: {
        fontSize: r.fs(12),
        fontWeight: '700',
        letterSpacing: 0.7,
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
        paddingBottom: r.ms(6),
      },
      rowDivider: { height: 1, backgroundColor: theme.colors.border, marginVertical: r.ms(2) },
      listRowBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 48,
        paddingVertical: r.ms(6),
        borderRadius: r.ms(10),
      },
      rowLeft: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10) },
      rowIcon: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(10),
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      rowLabel: { fontSize: r.fs(14.5), fontWeight: '600', color: theme.colors.text },
      footerActions: { paddingTop: r.ms(4) },
      pressed: { opacity: 0.78 },
    });

    return {
      mainColumn: sheet.mainColumn,
      standaloneBody: sheet.standaloneBody,
      accountCard: sheet.accountCard,
      accountAvatar: sheet.accountAvatar,
      accountCopy: sheet.accountCopy,
      accountEmail: sheet.accountEmail,
      roleBadge: sheet.roleBadge,
      roleBadgeText: sheet.roleBadgeText,
      sectionCard: sheet.sectionCard,
      sectionBlock: sheet.sectionBlock,
      sectionTitle: sheet.sectionTitle,
      divider: sheet.divider,
      segmentRow: sheet.segmentRow,
      segmentButton: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.segmentBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.primary : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      segmentText: (selected: boolean) => ({
        fontSize: r.fs(13.5),
        fontWeight: '700' as const,
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.text,
      }),
      listCard: sheet.listCard,
      listHeading: sheet.listHeading,
      rowDivider: sheet.rowDivider,
      listRow: ({ pressed }: PressableStateCallbackType) => [sheet.listRowBase, pressed && sheet.pressed],
      rowLeft: sheet.rowLeft,
      rowIcon: sheet.rowIcon,
      rowLabel: sheet.rowLabel,
      footerActions: sheet.footerActions,
    };
  }, [theme, r]);
}
