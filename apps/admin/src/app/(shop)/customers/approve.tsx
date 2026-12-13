import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import type { Customer } from '../../../api/types';
import { useFeatures, usePermissions } from '../../../features/access/queries';
import { activeClientStore } from '../../../features/access/store';
import { useSession } from '../../../features/auth/use-session';
import { useInfiniteCustomers, useUpdateCustomer } from '../../../features/customers/queries';
import { customFeatureNavItems } from '../../../features/navigation/shop-navigation';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, LoadingRows } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { Panel, ShopScreen } from '../../../ui/Shop';
import { ShopPageBanner } from '../../../ui/ShopHeader';
import { formatTableDate, tableDateOptions } from '../../../ui/table-date';

export default function ApproveCustomersRoute() {
  const { session } = useSession();
  const activePermissions = useStore(activeClientStore, (state) => state.permissions);
  const features = useFeatures();
  const { can } = usePermissions();
  if (!session) return <Redirect href="/sign-in" />;
  const approvalItems = customFeatureNavItems(
    session.account,
    activePermissions,
    session.account.role === 'admin' ? features.data : undefined,
  ).filter((item) => item.isApproval);
  const allowed = approvalItems.length > 0 || can('customers', 'read');
  if (!allowed) return <Redirect href="/settings" />;
  return <ApproveCustomersScreen approvalKeys={approvalItems.map((item) => item.key)} />;
}

/**
 * Client-scoped screen listing unverified customers with one-tap approval.
 */
function ApproveCustomersScreen({ approvalKeys }: { approvalKeys: readonly string[] }) {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t, language } = usePreferences();
  const { can } = usePermissions();
  const canEdit = can('customers', 'edit') || approvalKeys.some((key) => can(key, 'edit'));
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(formattingLocales[language], tableDateOptions), [language]);
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language]), [language]);

  const [searchText, setSearchText] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifiedNotice, setVerifiedNotice] = useState<string | null>(null);

  const query = useInfiniteCustomers(appliedQuery, true, false);
  const update = useUpdateCustomer();

  const items = useMemo(() => {
    const seen = new Set<string>();
    const list: Customer[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const customer of page.items) {
        if (seen.has(customer.id)) continue;
        seen.add(customer.id);
        list.push(customer);
      }
    }
    return list;
  }, [query.data?.pages]);

  const totalPending = query.data?.pages[0]?.pagination.totalItems ?? items.length;

  function clearSearch() {
    setSearchText('');
    setAppliedQuery('');
  }

  async function verifyOneTap(customer: Customer) {
    if (!canEdit || verifyingId !== null) return;
    setVerifyingId(customer.id);
    setVerifiedNotice(null);
    update.reset();
    try {
      await update.mutateAsync({
        id: customer.id,
        input: {
          name: customer.name,
          phone: customer.phone,
          address: customer.address,
          verified: true,
        },
      });
      setVerifiedNotice(t('customerVerifiedSuccess', { name: customer.name }));
    } catch {
      // Displayed via update.error
    } finally {
      setVerifyingId(null);
    }
  }

  return (
    <ShopScreen
      title={t('customerApprovals')}
      subtitle={t('customerApprovalsHelp')}
      hasInputs
      refreshing={query.isFetching && !query.isFetchingNextPage && !!query.data}
      onRefresh={() => void query.refetch()}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      }}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/customers'))}
      renderBanner={() => (
        <ShopPageBanner
          title={t('customerApprovals')}
          subtitle={t('customerApprovalsHelp')}
          photo="customers"
          bottomSlot={
            <View style={styles.searchPill}>
              <View aria-hidden style={styles.searchIcon}>
                <Icon name="search" tint={theme.colors.textMuted} size={16} />
              </View>
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder={t('searchApprovals')}
                placeholderTextColor={theme.colors.textMuted}
                accessibilityLabel={t('searchApprovals')}
                returnKeyType="search"
                maxLength={120}
                onSubmitEditing={() => setAppliedQuery(searchText.trim())}
                style={styles.searchInput}
              />
              {!!searchText && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('clearSearch')}
                  onPress={clearSearch}
                  style={styles.clearButton}
                >
                  <Icon name="close" tint={theme.colors.textMuted} size={15} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('search')}
                onPress={() => setAppliedQuery(searchText.trim())}
                style={styles.searchButton}
              >
                <Icon name="search" tint={theme.colors.white} size={15} />
              </Pressable>
            </View>
          }
        />
      )}
    >
      <View style={styles.toolbar}>
        <View style={styles.summaryRow}>
          <Icon name="customers" size={16} tint={theme.colors.textMuted} />
          <Text style={styles.summary}>
            {query.data
              ? t('pendingApprovalsCount', { count: numberFormat.format(totalPending) })
              : t('customerApprovals')}
          </Text>
        </View>
      </View>

      {verifiedNotice && (
        <View accessibilityLiveRegion="polite" style={styles.successBanner}>
          <Icon name="check" size={16} tint={theme.colors.primary} />
          <Text style={styles.successText}>{verifiedNotice}</Text>
        </View>
      )}

      <ApiFeedback error={update.error ?? query.error} retry={query.error ? () => void query.refetch() : undefined} />

      {query.isPending && !query.data && <LoadingRows count={4} />}

      {query.data && !query.error && items.length === 0 && (
        <Panel style={styles.emptyPanel}>
          <View aria-hidden style={styles.emptyIconBadge}>
            <Icon name={appliedQuery ? 'search' : 'check'} size={24} tint={theme.colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>{t(appliedQuery ? 'noResults' : 'noPendingApprovals')}</Text>
          <Text style={styles.emptySubtitle}>{t(appliedQuery ? 'noResultsApprovalsHelp' : 'noPendingApprovalsHelp')}</Text>
          {appliedQuery ? (
            <Button kind="secondary" icon="close" onPress={clearSearch}>
              {t('clearSearch')}
            </Button>
          ) : (
            <Button kind="secondary" onPress={() => void query.refetch()}>
              {t('refresh')}
            </Button>
          )}
        </Panel>
      )}

      <View style={styles.list}>
        {items.map((customer) => {
          const verifying = verifyingId === customer.id;
          return (
            <Panel key={customer.id} style={styles.card}>
              <View style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.customerName}>{customer.name}</Text>
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingBadgeText}>{t('unverifiedCustomer')}</Text>
                    </View>
                  </View>
                  <View style={styles.metaRow}>
                    <Icon name="phone" size={14} tint={theme.colors.textMuted} />
                    <Text selectable style={styles.metaText}>{customer.phone}</Text>
                  </View>
                  {!!customer.address && (
                    <View style={styles.metaRow}>
                      <Icon name="store" size={14} tint={theme.colors.textMuted} />
                      <Text style={styles.metaText}>{customer.address}</Text>
                    </View>
                  )}
                  <View style={styles.metaRow}>
                    <Icon name="calendar" size={13} tint={theme.colors.textMuted} />
                    <Text style={styles.dateText}>
                      {t('createdOn', { date: formatTableDate(customer.createdAt, dateFormat) ?? '—' })}
                    </Text>
                  </View>
                </View>

                {canEdit && (
                  <Button
                    icon="check"
                    disabled={verifyingId !== null}
                    onPress={() => void verifyOneTap(customer)}
                  >
                    {t(verifying ? 'verifyingCustomer' : 'verifyCustomer')}
                  </Button>
                )}
              </View>
            </Panel>
          );
        })}
      </View>

      {query.isFetchingNextPage && (
        <View style={styles.footerLoader}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      )}
    </ShopScreen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      searchPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        paddingVertical: r.ms(4),
        paddingLeft: r.ms(12),
        paddingRight: r.ms(5),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: '#2D202C',
        shadowOpacity: theme.isDark ? 0.28 : 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      },
      searchIcon: { alignItems: 'center', justifyContent: 'center' },
      searchInput: {
        flex: 1,
        minWidth: 0,
        paddingVertical: r.ms(7),
        fontSize: r.fs(14),
        color: theme.colors.text,
      },
      clearButton: {
        minWidth: 32,
        minHeight: 32,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
      },
      searchButton: {
        minWidth: 36,
        minHeight: 36,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      toolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      summaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
      },
      successBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.readySurface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      successText: {
        flex: 1,
        fontSize: r.fs(13),
        fontWeight: '600',
        color: theme.colors.text,
      },
      emptyPanel: {
        alignItems: 'center',
        paddingVertical: r.ms(28),
        paddingHorizontal: r.ms(20),
        gap: r.ms(10),
      },
      emptyIconBadge: {
        width: r.ms(52),
        height: r.ms(52),
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
      },
      emptyTitle: {
        fontSize: r.fs(16),
        fontWeight: '700',
        color: theme.colors.text,
        textAlign: 'center',
      },
      emptySubtitle: {
        fontSize: r.fs(13),
        color: theme.colors.textMuted,
        textAlign: 'center',
      },
      list: { gap: r.ms(10) },
      card: { padding: r.ms(14) },
      cardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(12),
        flexWrap: 'wrap',
      },
      cardInfo: { flex: 1, minWidth: 180, gap: r.ms(5) },
      nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        flexWrap: 'wrap',
      },
      metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
      },
      customerName: {
        fontSize: r.fs(16),
        fontWeight: '700',
        color: theme.colors.text,
      },
      pendingBadge: {
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(2),
        borderRadius: 999,
        backgroundColor: theme.colors.dangerSurface,
      },
      pendingBadgeText: {
        fontSize: r.fs(11),
        fontWeight: '600',
        color: theme.colors.danger,
      },
      metaText: {
        fontSize: r.fs(13),
        color: theme.colors.textMuted,
      },
      dateText: {
        fontSize: r.fs(12),
        color: theme.colors.textMuted,
      },
      footerLoader: {
        paddingVertical: r.ms(12),
        alignItems: 'center',
      },
    });
    return {
      ...sheet,
      summary: [theme.styles.Text, theme.styles.text.muted],
    };
  }, [theme, r]);
}
