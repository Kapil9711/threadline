import { useMemo } from 'react';
import { Pressable, type PressableStateCallbackType, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { RbacRole } from '../../api/types';
import { ApiFeedback, EmptyState, LoadingRows } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { usePreferences } from '../preferences/Provider';
import { useRoles } from './queries';

type Props = {
  open: boolean;
  selectedRoleId?: string;
  onSelect: (role: RbacRole) => void;
  onCreateRole: () => void;
  onClose: () => void;
};

/**
 * Bottom sheet displaying available RBAC roles with an option to create a new role.
 */
export function RolePickerSheet({ open, selectedRoleId, onSelect, onCreateRole, onClose }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const roles = useRoles();
  const items = roles.data ?? [];

  return (
    <BottomSheet open={open} title={t('selectRole')} onClose={onClose}>
      <View style={styles.container}>
        <Button icon="add" kind="secondary" onPress={onCreateRole}>
          {t('newRole')}
        </Button>

        <ApiFeedback error={roles.error} retry={() => void roles.refetch()} />
        {roles.isPending && !roles.data && <LoadingRows count={3} />}
        {roles.data && items.length === 0 && <EmptyState>{t('noRoles')}</EmptyState>}

        {items.length > 0 && (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
            {items.map((role) => {
              const selected = role.id === selectedRoleId;
              const enabledCount = role.permissions.filter((p) => p.read || p.create || p.edit || p.delete).length;
              return (
                <Pressable
                  key={role.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => onSelect(role)}
                  style={styles.option(selected)}
                >
                  <View style={styles.optionLeft}>
                    <View style={styles.iconBadge(selected)}>
                      <Icon
                        name="settings"
                        size={16}
                        tint={selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.primary}
                      />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text numberOfLines={1} style={styles.optionTitle}>{role.name}</Text>
                      <Text numberOfLines={1} style={styles.optionMeta}>
                        {enabledCount} {t('features')}
                      </Text>
                    </View>
                  </View>
                  {selected && (
                    <View style={styles.checkBadge}>
                      <Icon name="check" size={14} tint={theme.isDark ? '#211820' : theme.colors.white} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      container: { gap: r.ms(12) },
      list: { maxHeight: r.mvs(300) },
      listContent: { gap: r.ms(8) },
      optionBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        paddingVertical: r.ms(10),
        paddingHorizontal: r.ms(12),
        borderRadius: r.ms(14),
        borderWidth: 1,
      },
      optionLeft: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10), flex: 1, minWidth: 0 },
      iconBadgeBase: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(10),
        alignItems: 'center',
        justifyContent: 'center',
      },
      optionCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      optionTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      optionMeta: { fontSize: r.fs(12), color: theme.colors.textMuted },
      checkBadge: {
        width: r.ms(24),
        height: r.ms(24),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.82 },
    });

    return {
      container: sheet.container,
      list: sheet.list,
      listContent: sheet.listContent,
      option: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.optionBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      optionLeft: sheet.optionLeft,
      iconBadge: (selected: boolean) => [
        sheet.iconBadgeBase,
        { backgroundColor: selected ? theme.colors.primary : theme.colors.blush },
      ],
      optionCopy: sheet.optionCopy,
      optionTitle: sheet.optionTitle,
      optionMeta: sheet.optionMeta,
      checkBadge: sheet.checkBadge,
    };
  }, [theme, r]);
}
