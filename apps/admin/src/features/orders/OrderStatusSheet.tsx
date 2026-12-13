import type { ComponentProps } from 'react';
import { useMemo } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { orderStatuses, type OrderStatus } from '../../api/types';
import { ApiFeedback } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Icon, type IconName } from '../../ui/Icon';
import { statusLabel } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';

type SheetProps = Pick<ComponentProps<typeof BottomSheet>, 'open' | 'onClose' | 'returnFocusRef'> & {
  currentStatus: OrderStatus | undefined;
  pending: boolean;
  error: unknown;
  onSelect: (status: OrderStatus) => void;
};

const statusIcon: Record<OrderStatus, IconName> = {
  received: 'orders',
  in_progress: 'clock',
  ready: 'check',
  collected: 'store',
  cancelled: 'close',
};

/**
 * Bottom sheet displaying all available order statuses with icons and active indicator.
 */
export function OrderStatusSheet({ currentStatus, pending, error, onSelect, ...sheetProps }: SheetProps) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();

  return (
    <BottomSheet {...sheetProps} title={t('changeOrderStatus')} dismissDisabled={pending}>
      <View style={styles.list}>
        {orderStatuses.map((status) => {
          const selected = status === currentStatus;
          return (
            <Pressable
              key={status}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: pending || selected }}
              disabled={pending || selected}
              onPress={() => onSelect(status)}
              style={styles.option(selected)}
            >
              <View style={styles.leftCluster}>
                <View style={styles.iconBadge(status)}>
                  <Icon name={statusIcon[status]} tint={styles.iconTint(status)} size={18} />
                </View>
                <View style={styles.copy}>
                  <Text style={styles.optionTitle(selected)}>{t(statusLabel[status])}</Text>
                  {selected && <Text style={styles.currentHint}>{t('currentOrderStatus')}</Text>}
                </View>
              </View>
              {selected ? (
                <View style={styles.checkBadge}>
                  <Icon name="check" tint={theme.colors.white} size={14} />
                </View>
              ) : (
                <Icon name="chevronRight" tint={theme.colors.textMuted} size={16} />
              )}
            </Pressable>
          );
        })}
      </View>
      <ApiFeedback error={error} />
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const badgeBg: Record<OrderStatus, string> = {
      received: theme.isDark ? theme.colors.surface : theme.colors.blush,
      in_progress: theme.isDark ? theme.colors.surface : theme.colors.progressSurface,
      ready: theme.isDark ? theme.colors.surface : theme.colors.readySurface,
      collected: theme.isDark ? theme.colors.surface : theme.colors.readySurface,
      cancelled: theme.isDark ? theme.colors.surface : theme.colors.dangerSurface,
    };
    const badgeTint: Record<OrderStatus, string> = {
      received: theme.colors.primary,
      in_progress: theme.isDark ? theme.colors.progressSurface : '#6B4A14',
      ready: theme.isDark ? theme.colors.readySurface : '#2B5B3A',
      collected: theme.isDark ? theme.colors.readySurface : '#2B5B3A',
      cancelled: theme.colors.danger,
    };
    const sheet = StyleSheet.create({
      list: { gap: r.ms(10) },
      optionBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(12),
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(12),
        borderRadius: r.ms(16),
        borderWidth: 1,
        minHeight: 60,
      },
      leftCluster: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
      },
      iconBadgeBase: {
        width: r.ms(38),
        height: r.ms(38),
        borderRadius: r.ms(12),
        alignItems: 'center',
        justifyContent: 'center',
      },
      copy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      currentHint: {
        fontSize: r.fs(11),
        fontWeight: '600',
        color: theme.colors.textMuted,
      },
      checkBadge: {
        width: r.ms(26),
        height: r.ms(26),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.82 },
    });
    return {
      list: sheet.list,
      option: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.optionBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.blush : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      leftCluster: sheet.leftCluster,
      iconBadge: (status: OrderStatus) => [sheet.iconBadgeBase, { backgroundColor: badgeBg[status] }],
      iconTint: (status: OrderStatus) => badgeTint[status],
      copy: sheet.copy,
      optionTitle: (selected: boolean) => ({
        fontSize: r.fs(15),
        fontWeight: selected ? ('700' as const) : ('600' as const),
        color: selected ? theme.colors.primary : theme.colors.text,
      }),
      currentHint: sheet.currentHint,
      checkBadge: sheet.checkBadge,
    };
  }, [theme, r]);
}
