import { type ComponentRef, type RefObject, useEffect, useMemo, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Customer } from '../../api/types';
import { ApiFeedback, EmptyState, LoadingRows } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { usePermissions } from '../access/queries';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { useInfiniteCustomers } from './queries';

type Props = {
  open: boolean;
  selectedId?: string;
  onClose: () => void;
  onSelect: (customer: Customer) => void;
  onCreateCustomer?: () => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

/**
 * Bottom sheet for searching, creating, and selecting a customer with infinite scroll.
 */
export function CustomerPickerSheet({
  open,
  selectedId,
  onClose,
  onSelect,
  onCreateCustomer,
  returnFocusRef,
}: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t, language } = usePreferences();
  const { can } = usePermissions();
  const numberFormat = useMemo(() => new Intl.NumberFormat(formattingLocales[language], { useGrouping: false }), [language]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const customers = useInfiniteCustomers(query, open);
  const items = useMemo(() => customers.data?.pages.flatMap((page) => page.items) ?? [], [customers.data]);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setQuery('');
      return;
    }
    const timer = setTimeout(() => { setQuery(search.trim()); }, 250);
    return () => clearTimeout(timer);
  }, [open, search]);

  function runSearch() {
    setQuery(search.trim());
  }

  function clearSearch() {
    setSearch('');
    setQuery('');
  }

  return (
    <BottomSheet
      open={open}
      title={t('chooseCustomer')}
      onClose={onClose}
      onEndReached={() => {
        if (customers.hasNextPage && !customers.isFetchingNextPage) {
          void customers.fetchNextPage();
        }
      }}
      keyboardAvoiding
      returnFocusRef={returnFocusRef}
    >
      <View style={styles.searchPill}>
        <View aria-hidden style={styles.searchIcon}>
          <Icon name="search" tint={theme.colors.textMuted} size={16} />
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('searchCustomer')}
          placeholderTextColor={theme.colors.textMuted}
          accessibilityLabel={t('searchCustomer')}
          returnKeyType="search"
          maxLength={120}
          onSubmitEditing={runSearch}
          style={styles.searchInput}
        />
        {!!(search || query) && (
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
          onPress={runSearch}
          style={styles.searchButton}
        >
          <Icon name="search" tint={theme.colors.white} size={15} />
        </Pressable>
      </View>

      {can('customers', 'create') && onCreateCustomer && (
        <Button icon="add" kind="secondary" onPress={() => { onClose(); onCreateCustomer(); }}>
          {t('newCustomer')}
        </Button>
      )}

      <ApiFeedback error={customers.error} retry={() => void customers.refetch()} />
      {!customers.data && customers.isPending && <LoadingRows count={4} />}
      {customers.data && (
        <View style={styles.list}>
          {!items.length && (
            <EmptyState>{t(query ? 'noResults' : 'noCustomers')}</EmptyState>
          )}
          {items.map((item) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                style={styles.itemRow(selected)}
              >
                <View style={styles.itemContent}>
                  <View style={styles.itemTitleRow}>
                    {typeof item.srno === 'number' && (
                      <View style={styles.srnoBadge}>
                        <Text style={styles.srnoText}>#{numberFormat.format(item.srno)}</Text>
                      </View>
                    )}
                    <Text numberOfLines={1} style={styles.itemName}>{item.name}</Text>
                  </View>
                  <Text numberOfLines={1} style={styles.itemMeta}>{item.phone}</Text>
                </View>
              </Pressable>
            );
          })}
          {customers.isFetchingNextPage && <LoadingRows count={2} />}
        </View>
      )}
    </BottomSheet>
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
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      searchIcon: {
        alignItems: 'center',
        justifyContent: 'center',
      },
      searchInput: {
        flex: 1,
        minWidth: 0,
        minHeight: 36,
        color: theme.colors.text,
        fontSize: r.fs(13),
        paddingVertical: r.ms(4),
      },
      clearButtonBase: {
        width: 34,
        height: 34,
        borderRadius: r.ms(999),
        alignItems: 'center',
        justifyContent: 'center',
      },
      searchButtonBase: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      itemRowBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(10),
        borderRadius: r.ms(14),
        borderWidth: 1,
        minHeight: 52,
      },
      itemContent: {
        flex: 1,
        minWidth: 0,
        alignItems: 'flex-start',
        gap: r.ms(3),
      },
      itemTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        maxWidth: '100%',
      },
      srnoBadge: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(2),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
      },
      srnoText: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.colors.primary,
        fontVariant: ['tabular-nums'],
      },
      itemName: {
        fontSize: r.fs(14),
        fontWeight: '600',
        color: theme.colors.primary,
        flexShrink: 1,
      },
      itemMeta: {
        fontSize: r.fs(12),
        color: theme.colors.textMuted,
      },
      pressed: { opacity: 0.8 },
    });
    return {
      searchPill: sheet.searchPill,
      searchIcon: sheet.searchIcon,
      searchInput: sheet.searchInput,
      clearButton: ({ pressed }: PressableStateCallbackType) => [sheet.clearButtonBase, pressed && sheet.pressed],
      searchButton: ({ pressed }: PressableStateCallbackType) => [sheet.searchButtonBase, pressed && sheet.pressed],
      list: theme.styles.g2,
      itemRow: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.itemRowBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      itemContent: sheet.itemContent,
      itemTitleRow: sheet.itemTitleRow,
      srnoBadge: sheet.srnoBadge,
      srnoText: sheet.srnoText,
      itemName: sheet.itemName,
      itemMeta: sheet.itemMeta,
    };
  }, [theme, r]);
}
