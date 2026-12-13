import { useMemo } from 'react';
import { Pressable, type PressableStateCallbackType, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature } from '../../api/types';
import { ApiFeedback, EmptyState, LoadingRows } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { usePreferences } from '../preferences/Provider';
import { useFeatures } from './queries';

type Props = {
  open: boolean;
  selectedKeys: readonly string[];
  onToggleFeature: (feature: Feature) => void;
  onAddFeature: () => void;
  onClose: () => void;
};

/**
 * Bottom sheet listing all features with multi-select checkboxes and an Add New Feature button.
 */
export function FeaturePickerSheet({ open, selectedKeys, onToggleFeature, onAddFeature, onClose }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const features = useFeatures();
  const items = features.data ?? [];
  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  return (
    <BottomSheet open={open} title={t('selectFeatures')} onClose={onClose}>
      <View style={styles.container}>
        <Button icon="add" kind="secondary" onPress={onAddFeature}>
          {t('newFeature')}
        </Button>

        <ApiFeedback error={features.error} retry={() => void features.refetch()} />
        {features.isPending && !features.data && <LoadingRows count={3} />}
        {features.data && items.length === 0 && <EmptyState>{t('featuresHelp')}</EmptyState>}

        {items.length > 0 && (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
            {items.map((feature) => {
              const checked = selectedSet.has(feature.key);
              return (
                <Pressable
                  key={feature.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  onPress={() => onToggleFeature(feature)}
                  style={styles.option(checked)}
                >
                  <View style={styles.optionLeft}>
                    <View style={styles.checkbox(checked)}>
                      {checked && <Icon name="check" size={14} tint={theme.isDark ? '#211820' : theme.colors.white} />}
                    </View>
                    <View style={styles.optionCopy}>
                      <Text numberOfLines={1} style={styles.optionTitle}>{feature.name}</Text>
                      <Text numberOfLines={1} style={styles.optionMeta}>{feature.key}</Text>
                    </View>
                  </View>
                  {feature.builtIn && (
                    <View style={styles.builtInBadge}>
                      <Text style={styles.builtInText}>{t('builtIn')}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <Button icon="check" onPress={onClose}>
          {t('done')}
        </Button>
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
      checkboxBase: {
        width: r.ms(22),
        height: r.ms(22),
        borderRadius: r.ms(6),
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
      },
      optionCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      optionTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      optionMeta: { fontSize: r.fs(12), color: theme.colors.textMuted },
      builtInBadge: {
        paddingHorizontal: r.ms(8),
        paddingVertical: r.ms(3),
        borderRadius: r.ms(999),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      builtInText: { fontSize: r.fs(10.5), fontWeight: '600', color: theme.colors.textMuted },
      pressed: { opacity: 0.82 },
    });

    return {
      container: sheet.container,
      list: sheet.list,
      listContent: sheet.listContent,
      option: (checked: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.optionBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.blush : theme.colors.surface,
        },
        pressed && sheet.pressed,
      ],
      optionLeft: sheet.optionLeft,
      checkbox: (checked: boolean) => [
        sheet.checkboxBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.primary : theme.colors.surface,
        },
      ],
      optionCopy: sheet.optionCopy,
      optionTitle: sheet.optionTitle,
      optionMeta: sheet.optionMeta,
      builtInBadge: sheet.builtInBadge,
      builtInText: sheet.builtInText,
    };
  }, [theme, r]);
}
