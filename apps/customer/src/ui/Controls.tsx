import { forwardRef, type ComponentRef, type PropsWithChildren, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { Icon, type IconName } from './Icon';

type ButtonProps = PropsWithChildren<{
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  disabled?: boolean;
}>;

/**
 * Branded action button with accessible touch target and press feedback.
 */
export function Button({ children, onPress, kind = 'primary', icon, disabled }: ButtonProps) {
  const styles = useButtonStyles({ kind, disabled });
  const { theme } = useTheme();
  const tint = kind === 'secondary' ? theme.colors.text : '#FFFCFA';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.button}
    >
      {icon && <Icon name={icon} size={18} tint={tint} />}
      <Text style={styles.label}>{children}</Text>
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  error?: string;
  icon?: IconName;
};

/**
 * Labeled text input with focus styling and inline validation error message.
 */
export const Field = forwardRef<ComponentRef<typeof TextInput>, FieldProps>(function Field(
  { label, error, icon, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const styles = useFieldStyles({ focused, hasError: Boolean(error) });
  const { theme } = useTheme();

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        {icon && <Icon name={icon} size={18} tint={focused ? theme.colors.primary : theme.colors.textMuted} />}
        <TextInput
          ref={ref}
          placeholderTextColor={theme.colors.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          {...props}
        />
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
});

function useButtonStyles({ kind, disabled }: { kind: 'primary' | 'secondary' | 'danger'; disabled?: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const backgroundColor =
      kind === 'danger' ? theme.colors.danger
        : kind === 'secondary' ? theme.colors.surface
          : theme.colors.primary;
    const textColor = kind === 'secondary' ? theme.colors.text : '#FFFCFA';
    const sheet = StyleSheet.create({
      base: {
        minHeight: r.ms(46),
        paddingHorizontal: r.ms(18),
        paddingVertical: r.ms(10),
        borderRadius: r.ms(14),
        backgroundColor,
        borderWidth: kind === 'secondary' ? 1 : 0,
        borderColor: theme.colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: r.ms(8),
        opacity: disabled ? 0.55 : 1,
      },
      pressed: { opacity: 0.85 },
      label: {
        color: textColor,
        fontSize: r.fs(15),
        fontWeight: '700',
        lineHeight: r.ms(20),
        ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
      },
    });
    return {
      button: ({ pressed }: PressableStateCallbackType) => [sheet.base, pressed && !disabled && sheet.pressed],
      label: sheet.label,
    };
  }, [theme, r, kind, disabled]);
}

function useFieldStyles({ focused, hasError }: { focused: boolean; hasError: boolean }) {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    wrap: { gap: r.ms(6) },
    label: {
      fontSize: r.fs(13),
      fontWeight: '600',
      color: theme.colors.text,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: r.ms(10),
      minHeight: r.ms(48),
      paddingHorizontal: r.ms(14),
      borderRadius: r.ms(14),
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: hasError ? theme.colors.danger : focused ? theme.colors.primary : theme.colors.border,
    },
    input: {
      flex: 1,
      fontSize: r.fs(15),
      color: theme.colors.text,
      paddingVertical: r.ms(10),
    },
    error: {
      fontSize: r.fs(12.5),
      fontWeight: '600',
      color: theme.colors.danger,
    },
  }), [theme, r, focused, hasError]);
}
