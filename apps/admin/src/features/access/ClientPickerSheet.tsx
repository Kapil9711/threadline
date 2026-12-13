import { type ComponentRef, type RefObject, useEffect, useMemo, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Client } from '../../api/types';
import { ApiFeedback, EmptyState, LoadingRows } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { usePreferences } from '../preferences/Provider';
import { AddClientSheet } from './AddClientSheet';
import { useInfiniteClients, usePermissions, useRoles } from './queries';

/**
 * Bottom sheet for searching, creating, and switching the active client with infinite scroll.
 */
export function ClientPickerSheet({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
}) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const clients = useInfiniteClients(query, open);
  const items = useMemo(() => clients.data?.pages.flatMap((page) => page.items) ?? [], [clients.data]);
  const roles = useRoles();
  const { activeClient, selectClient, clearClient } = usePermissions();

  useEffect(() => {
    if (!open) {
      setSearch('');
      setQuery('');
      setAddOpen(false);
      return;
    }
    const timer = setTimeout(() => { setQuery(search.trim()); }, 250);
    return () => clearTimeout(timer);
  }, [open, search]);

  function pickClient(item: Client) {
    const role = roles.data?.find((entry) => entry.id === item.roleId);
    selectClient(item, role?.permissions ?? []);
    onClose();
  }

  function runSearch() {
    setQuery(search.trim());
  }

  function clearSearch() {
    setSearch('');
    setQuery('');
  }

  return (
    <>
    <BottomSheet
      open={open && !addOpen}
      title={t('selectClient')}
      onClose={onClose}
      onEndReached={() => {
        if (clients.hasNextPage && !clients.isFetchingNextPage) {
          void clients.fetchNextPage();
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
          placeholder={t('searchClients')}
          placeholderTextColor={theme.colors.textMuted}
          accessibilityLabel={t('searchClients')}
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

      <View style={styles.actions}>
        <Button icon="add" kind="secondary" onPress={() => setAddOpen(true)}>{t('addClient')}</Button>
        {activeClient && <Button kind="quiet" onPress={() => { clearClient(); onClose(); }}>{t('switchToAdmin')}</Button>}
      </View>

      <ApiFeedback error={clients.error} retry={() => void clients.refetch()} />
      {!clients.data && clients.isPending && <LoadingRows count={4} />}
      {clients.data && (
        <View style={styles.list}>
          {!items.length && <EmptyState>{t(query ? 'noResults' : 'noClients')}</EmptyState>}
          {items.map((item) => {
            const selected = activeClient?.id === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => pickClient(item)}
                style={styles.itemRow(selected)}
              >
                <View style={styles.itemContent}>
                  <Text numberOfLines={1} style={styles.itemName}>{item.name} · {item.labelName}</Text>
                  <Text numberOfLines={1} style={styles.itemMeta}>{item.roleName} · {item.mobileNumber}</Text>
                </View>
              </Pressable>
            );
          })}
          {clients.isFetchingNextPage && <LoadingRows count={2} />}
        </View>
      )}
      <Text style={styles.hint}>{t('clientsHelp')}</Text>
    </BottomSheet>
    <AddClientSheet
      open={open && addOpen}
      onClose={() => setAddOpen(false)}
      onCreated={() => setAddOpen(false)}
    />
    </>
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
      searchIcon: { alignItems: 'center', justifyContent: 'center' },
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
      actions: { flexWrap: 'wrap', alignItems: 'center' },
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
      itemName: {
        fontSize: r.fs(14),
        fontWeight: '600',
        color: theme.colors.primary,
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
      actions: [theme.styles.row, theme.styles.g2, sheet.actions],
      list: theme.styles.g2,
      hint: [theme.styles.Text, theme.styles.text.muted],
      itemRow: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.itemRowBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      itemContent: sheet.itemContent,
      itemName: sheet.itemName,
      itemMeta: sheet.itemMeta,
    };
  }, [theme, r]);
}
