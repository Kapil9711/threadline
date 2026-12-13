import { useMemo, useState, type ComponentRef, type PropsWithChildren, type Ref } from 'react';
import type { PressableStateCallbackType } from 'react-native';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useResponsive, useTheme } from 'react-native-fluid-styles';
import { languageNames } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { buttonLabelTypography } from './button-typography';
import { Icon, type IconName } from './Icon';

type ButtonProps = PropsWithChildren<{
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  selected?: boolean;
  disabled?: boolean;
  inverse?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  radioLanguage?: 'en' | 'hi';
  ref?: Ref<ComponentRef<typeof Pressable>>;
}>;

export function Button({ children, onPress, kind = 'primary', selected, disabled, inverse, icon, style, radioLanguage, ref }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  const r = useResponsive();
  const primary = kind === 'primary';
  const danger = kind === 'danger';
  const tint = ((primary || danger) && !selected)
    ? (theme.isDark ? '#211820' : theme.colors.white)
    : inverse && !selected
      ? theme.colors.white
      : theme.colors.primary;
  const styles = useStyles({ disabled, style, kind, focused, selected, primary, tint });
  return <Pressable ref={ref} accessibilityRole={radioLanguage ? 'radio' : 'button'}
    accessibilityLanguage={radioLanguage && (radioLanguage === 'hi' ? 'hi-IN' : 'en-IN')}
    accessibilityState={radioLanguage ? { checked: selected, disabled } : { selected, disabled }}
    disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={styles.pressable}>
    <View pointerEvents="none" style={styles.surface}>
      {icon && <Icon name={icon} tint={tint} size={r.ms(16)} />}
      <Text style={styles.label}>
        {children}
      </Text>
    </View>
  </Pressable>;
}

export function LanguageSwitch() {
  const styles = useLanguageSwitchStyles();
  const { language, setLanguage, t } = usePreferences();
  return <View accessibilityRole="radiogroup" accessibilityLabel={t('language')} style={styles.options}>
    {(['en', 'hi'] as const).map((item) => <Button key={item} radioLanguage={item} kind="secondary"
      selected={language === item} onPress={() => setLanguage(item)}>{languageNames[item]}</Button>)}
  </View>;
}

export function PreferenceError() {
  const styles = usePreferenceErrorStyles();
  const { storageError, retry, t } = usePreferences();
  if (!storageError) return null;
  return <View style={styles.panel}>
    <Text accessibilityRole="alert" style={styles.message}>{t('preferenceError')}</Text>
    <Button kind="quiet" onPress={retry}>{t('retry')}</Button>
  </View>;
}

function usePreferenceErrorStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      panel: { backgroundColor: theme.colors.dangerSurface },
    });
    return {
      panel: [theme.styles.Card, theme.styles.g1, sheet.panel],
      message: [theme.styles.Text, theme.styles.text.danger],
    };
  }, [theme]);
}

function useLanguageSwitchStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      options: { flexWrap: 'wrap' },
    });
    return {
      options: [theme.styles.row, theme.styles.g2, sheet.options],
    };
  }, [theme]);
}

function useStyles({ disabled, style, kind, focused, selected, primary, tint }: Pick<
  ButtonProps, 'disabled' | 'style' | 'selected'
> & { kind: NonNullable<ButtonProps['kind']>; focused: boolean; primary: boolean; tint: string }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      surface: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        minHeight: kind === 'quiet' ? 38 : 44,
        paddingHorizontal: r.ms(kind === 'quiet' ? 10 : 14), paddingVertical: r.ms(kind === 'quiet' ? 6 : 8),
        borderRadius: r.ms(12), borderWidth: 1,
        borderColor: focused ? theme.colors.accent : kind === 'secondary' && !selected ? theme.colors.border : 'transparent',
        backgroundColor: selected ? theme.colors.blush : kind === 'danger' ? theme.colors.danger : primary ? theme.colors.primary : kind === 'secondary' ? theme.colors.surface : 'transparent',
      },
      label: { color: tint, ...buttonLabelTypography(r.fs(13.5)), fontWeight: '600', textAlign: 'center', flexShrink: 1 },
    });
    return {
      pressable: ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> => [{ minHeight: 44, justifyContent: 'center', opacity: pressed || disabled ? 0.7 : 1 }, style],
      surface: [theme.styles.g1, sheet.surface],
      label: sheet.label,
    };
  }, [theme, r, disabled, style, kind, focused, selected, primary, tint]);
}
