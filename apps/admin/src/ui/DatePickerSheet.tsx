import { type ComponentRef, type RefObject, useEffect, useMemo, useState } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { formattingLocales } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { displayFont } from './theme';

type Props = {
  open: boolean;
  value: string;
  title: string;
  onClose: () => void;
  onSelect: (isoDate: string) => void;
  returnFocusRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

function toIsoDate(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIsoMonth(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]) - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

/**
 * Branded calendar date picker rendered inside BottomSheet.
 */
export function DatePickerSheet({ open, value, title, onClose, onSelect, returnFocusRef }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { language } = usePreferences();
  const locale = formattingLocales[language];
  const initial = parseIsoMonth(value);
  const [cursor, setCursor] = useState(initial);

  useEffect(() => {
    if (open) setCursor(parseIsoMonth(value));
  }, [open, value]);

  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(cursor.year, cursor.month, 1)),
    [locale, cursor.year, cursor.month],
  );

  const weekdays = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    // Jan 4, 2026 is a Sunday
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2026, 0, 4 + index)));
  }, [locale]);

  const quickDates = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    return [0, 1, 3, 7].map((offset) => {
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      return {
        iso: toIsoDate(target.getFullYear(), target.getMonth(), target.getDate()),
        label: formatter.format(target),
      };
    });
  }, [locale, todayIso]);

  const firstDayOfWeek = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  function shiftMonth(delta: number) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  return (
    <BottomSheet open={open} title={title} onClose={onClose} returnFocusRef={returnFocusRef}>
      <View style={styles.quickRow}>
        {quickDates.map((item) => {
          const selected = item.iso === value;
          return (
            <Pressable
              key={item.iso}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => { onSelect(item.iso); onClose(); }}
              style={styles.quickChip(selected)}
            >
              <Text style={styles.quickChipText(selected)}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.monthBar}>
        <Pressable accessibilityRole="button" onPress={() => shiftMonth(-1)} style={styles.navButton}>
          <Icon name="chevronLeft" tint={theme.colors.primary} size={18} />
        </Pressable>
        <Text style={styles.monthTitle}>{monthLabel}</Text>
        <Pressable accessibilityRole="button" onPress={() => shiftMonth(1)} style={styles.navButton}>
          <Icon name="chevronRight" tint={theme.colors.primary} size={18} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {weekdays.map((day, index) => (
          <View key={`${day}-${index}`} style={styles.dayCell}>
            <Text style={styles.weekday}>{day}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.weekRow}>
            {week.map((day, dayIndex) => {
              if (!day) return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.dayCell} />;
              const iso = toIsoDate(cursor.year, cursor.month, day);
              const selected = iso === value;
              const isToday = iso === todayIso;
              return (
                <View key={iso} style={styles.dayCell}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => { onSelect(iso); onClose(); }}
                    style={styles.dayButton(selected, isToday)}
                  >
                    <Text style={styles.dayText(selected, isToday)}>{day}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: r.ms(8) },
      quickChipBase: {
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(7),
        borderRadius: r.ms(999),
        borderWidth: 1,
      },
      monthBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: r.ms(4),
      },
      navButtonBase: {
        width: 40,
        height: 40,
        borderRadius: r.ms(12),
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      },
      monthTitle: {
        fontFamily: displayFont,
        fontWeight: '700',
        fontSize: r.fs(17),
        color: theme.colors.primary,
      },
      weekRow: {
        flexDirection: 'row',
        alignItems: 'center',
      },
      dayCell: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: r.ms(2),
      },
      weekday: {
        fontSize: r.fs(11),
        fontWeight: '700',
        color: theme.colors.textMuted,
      },
      grid: { gap: r.ms(4) },
      dayButtonBase: {
        width: r.ms(38),
        height: r.ms(38),
        borderRadius: r.ms(12),
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.78 },
    });
    return {
      quickRow: sheet.quickRow,
      quickChip: (selected: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.quickChipBase,
        {
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          backgroundColor: selected ? theme.colors.primary : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      quickChipText: (selected: boolean) => ({
        fontSize: r.fs(12),
        fontWeight: '600' as const,
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : theme.colors.primary,
      }),
      monthBar: sheet.monthBar,
      navButton: ({ pressed }: PressableStateCallbackType) => [sheet.navButtonBase, pressed && sheet.pressed],
      monthTitle: sheet.monthTitle,
      weekRow: sheet.weekRow,
      dayCell: sheet.dayCell,
      weekday: sheet.weekday,
      grid: sheet.grid,
      dayButton: (selected: boolean, isToday: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.dayButtonBase,
        {
          backgroundColor: selected ? theme.colors.primary : isToday ? theme.colors.blush : 'transparent',
          borderWidth: isToday && !selected ? 1 : 0,
          borderColor: theme.colors.primary,
        },
        pressed && sheet.pressed,
      ],
      dayText: (selected: boolean, isToday: boolean) => ({
        fontSize: r.fs(13),
        fontWeight: selected || isToday ? ('700' as const) : ('500' as const),
        color: selected ? (theme.isDark ? '#211820' : theme.colors.white) : isToday ? theme.colors.primary : theme.colors.text,
        fontVariant: ['tabular-nums'] as ('tabular-nums')[],
      }),
    };
  }, [theme, r]);
}
