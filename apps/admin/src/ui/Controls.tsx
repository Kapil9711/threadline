import { type PropsWithChildren, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { languageNames } from '../features/preferences/messages';
import { usePreferences } from '../features/preferences/Provider';
import { Icon, type IconName } from './Icon';
import { color } from './theme';
import { useResponsive, useTheme } from 'react-native-fluid-styles';

export function Button({ children, onPress, kind = 'primary', selected, disabled, icon }: PropsWithChildren<{
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'quiet';
  selected?: boolean;
  disabled?: boolean;
  icon?: IconName;
}>) {
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  const responsive = useResponsive();
  const fluid = StyleSheet.create({
    button: { minHeight: responsive.tokens.button.md, paddingHorizontal: responsive.tokens.padding.md, paddingVertical: responsive.tokens.padding.sm,
      borderRadius: responsive.tokens.radius.md, gap: responsive.tokens.spacing.xs },
    primary: { backgroundColor: theme.colors.primary },
    secondary: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
    selected: { backgroundColor: theme.colors.accent, borderColor: theme.colors.primary },
    focused: { borderColor: theme.colors.primary },
    buttonText: { fontSize: responsive.tokens.font.sm, color: theme.colors.primary },
    inverse: { color: theme.colors.surface },
    error: { backgroundColor: theme.colors.danger, borderRadius: responsive.tokens.radius.md, padding: responsive.tokens.padding.sm },
  });
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
      onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={({ pressed }) => [
        styles.button, fluid.button, kind === 'primary' && fluid.primary, kind === 'secondary' && fluid.secondary,
        selected && fluid.selected, (pressed || disabled) && styles.pressed, focused && fluid.focused,
      ]}>
      {icon && <Icon name={icon} tint={kind === 'primary' ? theme.colors.surface : theme.colors.primary} size={responsive.tokens.icon.sm} />}
      <Text style={[styles.buttonText, fluid.buttonText, kind === 'primary' && fluid.inverse]}>{children}</Text>
    </Pressable>
  );
}

export function LanguageSwitch() {
  const { language, setLanguage, t } = usePreferences();
  const { theme } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('language')} style={styles.row}>
      {(['en', 'hi'] as const).map((item) => (
        <Pressable key={item} accessibilityRole="radio" accessibilityLanguage={item === 'hi' ? 'hi-IN' : 'en-IN'}
          accessibilityState={{ checked: language === item }} onPress={() => setLanguage(item)}
          style={({ pressed }) => [styles.button, language === item && { backgroundColor: theme.colors.accent, borderColor: theme.colors.primary }, pressed && styles.pressed]}>
          <Text accessibilityLanguage={item === 'hi' ? 'hi-IN' : 'en-IN'} style={[styles.buttonText,{color:theme.colors.primary}]}>{languageNames[item]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function PreferenceError() {
  const { storageError, retry, t } = usePreferences();
  const { theme } = useTheme();
  const r = useResponsive();
  if (!storageError) return null;
  return (
    <View style={[styles.error,{backgroundColor:theme.colors.danger,borderRadius:r.tokens.radius.md,padding:r.tokens.padding.sm}]}>
      <Text accessibilityRole="alert" style={[styles.errorText,{color:theme.colors.surface}]}>{t('preferenceError')}</Text>
      <Button kind="quiet" onPress={retry}>{t('retry')}</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { minHeight: 48, borderWidth: 2, borderColor: 'transparent', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.plum },
  secondary: { backgroundColor: color.surface, borderColor: color.line, borderWidth: 1 },
  selected: { backgroundColor: color.rose, borderColor: color.plum },
  focused: { borderColor: color.plum },
  pressed: { opacity: 0.75 },
  buttonText: { fontSize: 15, fontWeight: '600', color: color.plum, textAlign: 'center' },
  inverse: { color: color.surface },
  error: { backgroundColor: color.dangerSurface, borderRadius: 12, padding: 8 },
  errorText: { color: color.danger, padding: 6 },
});
