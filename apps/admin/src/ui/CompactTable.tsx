import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { PressableStateCallbackType, StyleProp, ViewStyle } from 'react-native';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import type { Page, Pagination } from '../api/types';
import { formattingLocales } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { buttonLabelTypography } from './button-typography';
import { Icon, type IconName } from './Icon';
import { tablePageNumbers, tablePageRange, tableRowNumber } from './table-pagination';

export type TableColumn<Row> = {
  key: string;
  title: string;
  weight: number;
  hideOnCompact?: boolean;
  render: (row: Row, compact: boolean) => ReactNode;
};

type TableProps<Row extends { id: string; srno?: number }> = {
  label: string;
  columns: readonly TableColumn<Row>[];
  data: Page<Row> | undefined;
  loading: boolean;
  busy: boolean;
  skeletonRows: number;
  emptyMessage: string;
  emptyIcon?: IconName;
  serialNumbers?: boolean;
  onPage: (page: number) => void;
};

export function CompactTable<Row extends { id: string; srno?: number }>({
  label, columns, data, loading, busy, skeletonRows, emptyMessage, emptyIcon = 'overview', serialNumbers = false, onPage,
}: TableProps<Row>) {
  const { theme } = useTheme();
  const r = useResponsive();
  const { fontScale } = useWindowDimensions();
  const { t, language } = usePreferences();
  const rowNumbers = useMemo(() => new Intl.NumberFormat(formattingLocales[language], { useGrouping: false }), [language]);
  const [width, setWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);
  const pulse = useRef(new Animated.Value(0.85)).current;
  const compact = (width || r.width) < 480 || fontScale >= 1.3;
  const styles = useStyles({ skeletonRows, compact, pulse });
  const visible = columns.filter(column => !compact || !column.hideOnCompact);
  const outOfRange = data && data.pagination.page > Math.max(1, data.pagination.totalPages);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!loading || data || reduceMotion) {
      pulse.setValue(0.85);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.42, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true, isInteraction: false }),
        Animated.timing(pulse, { toValue: 0.92, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true, isInteraction: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [loading, data, reduceMotion, pulse]);

  if (!data && !loading) return null;

  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={styles.table}>
    <View role="table" accessibilityLabel={label} aria-busy={!!data && busy}>
      <View role="row" style={styles.header}>
        {serialNumbers && <Text role="columnheader" style={styles.serialHeader}>{t('serialNumber')}</Text>}
        {visible.map(column => <Text key={column.key} role="columnheader" style={styles.columnTitle(column.weight)}>{column.title}</Text>)}
      </View>
      <View style={styles.tableBody}>
        {loading && !data && <View accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')} accessibilityState={{ busy: true }}>
          {Array.from({ length: skeletonRows }, (_, index) => <View key={index} aria-hidden style={styles.loadingRow(index)}>
            {serialNumbers && <View style={styles.serialCell}><Animated.View style={styles.serialSkeleton} /></View>}
            {visible.map((column, columnIndex) => <View key={column.key} style={styles.loadingCell(column.weight)}>
              {compact && columnIndex === 0 ? (
                <View style={styles.skeletonStack}>
                  <Animated.View style={styles.skeletonPrimary} />
                  <Animated.View style={styles.skeletonSecondary} />
                  <Animated.View style={styles.skeletonTertiary} />
                </View>
              ) : (
                <Animated.View style={styles.skeletonBar(columnIndex)} />
              )}
            </View>)}
          </View>)}
        </View>}
        {data?.items.map((row, index) => {
          const hasSrno = typeof row.srno === 'number';
          const serial = hasSrno ? row.srno! : tableRowNumber(data.pagination, index);
          return <View key={row.id} role="row" style={styles.row(index)}>
            {serialNumbers && <View role="cell" style={styles.serialCell}>
              {hasSrno ? (
                <View style={styles.srnoBadge}>
                  <Text style={styles.srnoBadgeText}>#{rowNumbers.format(serial)}</Text>
                </View>
              ) : (
                <Text style={styles.serialValue}>{rowNumbers.format(serial)}</Text>
              )}
            </View>}
            {visible.map(column => <View key={column.key} role="cell" style={styles.cell(column.weight)}>
              {column.render(row, compact)}
            </View>)}
          </View>;
        })}
        {data?.items.length === 0 && <View style={styles.emptyState}>
          <View aria-hidden style={styles.emptyIconBadge}>
            <Icon name={outOfRange ? 'overview' : emptyIcon} tint={theme.colors.primary} size={r.ms(26)} />
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.emptyMessage}>{outOfRange ? t('pageUnavailable') : emptyMessage}</Text>
        </View>}
      </View>
    </View>
    {data && (data.pagination.totalItems > 0 || outOfRange) && <TablePagination
      data={data.pagination} rowCount={data.items.length} compact={compact} busy={busy} onPage={onPage} />}
  </View>;
}

export function TableText({ children, emphasis = false, selectable = false }: { children: ReactNode; emphasis?: boolean; selectable?: boolean }) {
  const styles = useTableTextStyles({ emphasis });
  return <Text selectable={selectable} style={styles.text}>{children}</Text>;
}

function TablePagination({ data, rowCount, compact, busy, onPage }: {
  data: Pagination; rowCount: number; compact: boolean; busy: boolean; onPage: (page: number) => void;
}) {
  const styles = useTablePaginationStyles();
  const { t, language } = usePreferences();
  const range = tablePageRange(data, rowCount);
  const pages = tablePageNumbers(data.page, data.totalPages, compact ? 3 : 5);
  const previous = Math.min(data.page - 1, Math.max(1, data.totalPages));
  const formatter = new Intl.NumberFormat(formattingLocales[language]);
  return <View role="navigation" accessibilityLabel={t('tablePagination')} style={styles.pagination}>
    <Text accessibilityLiveRegion="polite"
      accessibilityLabel={!busy && range ? t('recordRange', { ...range, total: data.totalItems }) + '. ' + t('pages', { page: data.page, total: data.totalPages }) : undefined}
      style={styles.range}>
      {busy ? t('loadingRecords') : range ? t('recordRange', { ...range, total: data.totalItems }) : t('totalRecords', { count: data.totalItems })}
    </Text>
    <View style={styles.buttons}>
      <PageButton label={t('previous')} icon="chevronLeft" disabled={busy || data.page <= 1} onPress={() => onPage(previous)} />
      {pages.map(page => <PageButton key={page} label={t('goToPage', { page })} value={formatter.format(page)}
        selected={page === data.page} disabled={busy || page === data.page} onPress={() => onPage(page)} />)}
      <PageButton label={t('nextPage')} icon="chevronRight" disabled={busy || data.page >= data.totalPages} onPress={() => onPage(data.page + 1)} />
    </View>
  </View>;
}

function PageButton({ label, value, icon, selected, disabled, onPress }: {
  label: string; value?: string; icon?: 'chevronLeft' | 'chevronRight'; selected?: boolean; disabled: boolean; onPress: () => void;
}) {
  const { theme } = useTheme();
  const r = useResponsive();
  const [focused, setFocused] = useState(false);
  const tint = selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.primary;
  const styles = usePageButtonStyles({ focused, selected, disabled, tint });

  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={styles.pressable}>
    {icon ? <Icon name={icon} tint={tint} size={r.ms(17)} /> : <Text style={styles.label}>{value}</Text>}
  </Pressable>;
}

function usePageButtonStyles({ focused, selected, disabled, tint }: { focused: boolean; selected: boolean | undefined; disabled: boolean; tint: string }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      label: { color: tint, fontWeight: '600', ...buttonLabelTypography(r.fs(12)) },
    });
    return {
      ...sheet,
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => ({
        minHeight: 44, minWidth: Math.max(32, r.ms(34)), paddingHorizontal: r.ms(5), borderRadius: r.ms(9),
        alignItems: 'center', justifyContent: 'center', borderWidth: 1,
        borderColor: focused ? theme.colors.primary : selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected ? theme.colors.primary : pressed ? theme.colors.blush : theme.colors.surface,
        opacity: disabled && !selected ? 0.5 : 1,
      }),
    };
  }, [theme, r, focused, selected, disabled, tint]);
}

function useTablePaginationStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      pagination: {
        borderTopWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface,
        paddingHorizontal: r.ms(14), paddingVertical: r.ms(10), flexDirection: 'row',
        flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: r.ms(8),
      },
      range: { fontSize: r.fs(12), color: theme.colors.textMuted, flexShrink: 1 },
      buttons: { gap: r.ms(4), flexWrap: 'nowrap', alignItems: 'center' },
    });
    return {
      pagination: sheet.pagination,
      range: sheet.range,
      buttons: [theme.styles.row, sheet.buttons],
    };
  }, [theme, r]);
}

function useTableTextStyles({ emphasis }: { emphasis: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    text: {
      color: emphasis ? theme.colors.text : theme.colors.textMuted,
      fontSize: r.fs(emphasis ? 14 : 12), fontWeight: emphasis ? '600' : '400',
    },
  }), [theme, r, emphasis]);
}

function useStyles({ skeletonRows, compact, pulse }: { skeletonRows: number; compact: boolean; pulse: Animated.Value }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const rowHeight = (compact ? 56 : 42) + r.ms(4);
    const bodyHeight = skeletonRows * rowHeight;
    const skeletonWidths = ['78%', '64%', '86%', '56%'] as const;
    const sheet = StyleSheet.create({
      rowLayout: {
        flexDirection: 'row' as const, paddingHorizontal: r.ms(10),
        gap: r.ms(8), alignItems: 'center' as const,
      },
      tableBody: { minHeight: bodyHeight },
      dataRow: { minHeight: rowHeight, borderTopWidth: 1, borderColor: theme.colors.border },
      rowPadding: { paddingVertical: r.ms(5) },
      serialCell: { width: r.ms(44), alignItems: 'flex-start' },
      serialHeader: { width: r.ms(44), textAlign: 'left', color: theme.colors.white, fontSize: r.fs(12), fontWeight: '700' },
      serialValue: { color: theme.colors.textMuted, fontSize: r.fs(12), fontVariant: ['tabular-nums'] },
      srnoBadge: {
        paddingHorizontal: r.ms(7),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
      },
      srnoBadgeText: {
        color: theme.colors.primary,
        fontSize: r.fs(11),
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
      },
      alternateRow: { backgroundColor: theme.colors.background },
      standardRow: { backgroundColor: theme.colors.surface },
      table: {
        borderRadius: r.ms(18), borderWidth: 1, borderColor: theme.colors.border,
        overflow: 'hidden', backgroundColor: theme.colors.surface,
      },
      header: {
        minHeight: r.ms(42), paddingVertical: r.ms(10), backgroundColor: theme.colors.brandBackdrop,
      },
      skeletonStack: { gap: r.ms(6) },
      skeletonBase: { borderRadius: r.ms(6), backgroundColor: theme.colors.blush },
      serialSkeletonSize: { width: r.ms(16), height: r.ms(12) },
      skeletonPrimarySize: { height: r.ms(13), width: '72%' },
      skeletonSecondarySize: { height: r.ms(10), width: '88%' },
      skeletonTertiarySize: { height: r.ms(10), width: '54%' },
      emptyState: {
        minHeight: bodyHeight,
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(12),
        padding: r.ms(24),
        borderTopWidth: 1,
        borderColor: theme.colors.border,
      },
      emptyIconBadge: {
        width: r.ms(56),
        height: r.ms(56),
        borderRadius: r.ms(20),
        backgroundColor: theme.isDark ? theme.colors.background : theme.colors.blush,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      },
      emptyMessage: { textAlign: 'center', maxWidth: r.ms(260) },
    });
    return {
      table: sheet.table,
      tableBody: sheet.tableBody,
      serialCell: sheet.serialCell,
      serialHeader: sheet.serialHeader,
      serialValue: sheet.serialValue,
      srnoBadge: sheet.srnoBadge,
      srnoBadgeText: sheet.srnoBadgeText,
      header: [sheet.rowLayout, sheet.header],
      columnTitle: (weight: number) => ({
        flex: weight, minWidth: 0, color: theme.colors.white, fontSize: r.fs(12), fontWeight: '700' as const,
      }),
      loadingRow: (index: number) => [sheet.rowLayout, sheet.dataRow, sheet.rowPadding, index % 2 ? sheet.alternateRow : sheet.standardRow],
      loadingCell: (weight: number) => ({ flex: weight, minWidth: 0 }),
      skeletonStack: sheet.skeletonStack,
      serialSkeleton: [sheet.skeletonBase, sheet.serialSkeletonSize, { opacity: pulse }],
      skeletonPrimary: [sheet.skeletonBase, sheet.skeletonPrimarySize, { opacity: pulse }],
      skeletonSecondary: [sheet.skeletonBase, sheet.skeletonSecondarySize, { opacity: pulse }],
      skeletonTertiary: [sheet.skeletonBase, sheet.skeletonTertiarySize, { opacity: pulse }],
      skeletonBar: (columnIndex: number) => [
        sheet.skeletonBase,
        { height: r.ms(12), width: skeletonWidths[columnIndex % skeletonWidths.length], opacity: pulse },
      ],
      row: (index: number) => [sheet.rowLayout, sheet.dataRow, sheet.rowPadding, index % 2 ? sheet.alternateRow : sheet.standardRow],
      cell: (weight: number) => ({ flex: weight, minWidth: 0 }),
      emptyState: sheet.emptyState,
      emptyIconBadge: sheet.emptyIconBadge,
      emptyMessage: [theme.styles.Text, theme.styles.text.muted, sheet.emptyMessage],
    };
  }, [theme, r, skeletonRows, compact, pulse]);
}
