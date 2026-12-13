import { BlurView } from 'expo-blur';
import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { Button } from './Controls';
import { Icon } from './Icon';
import { displayFont } from './theme';

type ErrorModalProps = {
  open: boolean;
  title: string;
  message: string;
  actionLabel?: string;
  onClose: () => void;
};

/**
 * Branded modal for customer verification and API errors with blurred backdrop.
 */
export function ErrorModal({ open, title, message, actionLabel = 'OK', onClose }: ErrorModalProps) {
  const styles = useStyles();
  const { theme } = useTheme();

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <BlurView intensity={22} tint={theme.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Icon name="alert" size={28} tint={theme.colors.danger} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <Button onPress={onClose}>{actionLabel}</Button>
        </View>
      </View>
    </Modal>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: r.ms(20),
      backgroundColor: 'rgba(33, 24, 32, 0.45)',
    },
    card: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: theme.colors.surface,
      borderRadius: r.ms(24),
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: r.ms(22),
      gap: r.ms(12),
      shadowColor: '#2D202C',
      shadowOpacity: 0.22,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 10,
    },
    iconWrap: {
      width: r.ms(52),
      height: r.ms(52),
      borderRadius: r.ms(999),
      backgroundColor: theme.colors.dangerSurface,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    title: {
      textAlign: 'center',
      fontFamily: displayFont,
      fontSize: r.fs(20),
      fontWeight: '700',
      color: theme.colors.text,
    },
    message: {
      textAlign: 'center',
      fontSize: r.fs(14),
      lineHeight: r.ms(20),
      color: theme.colors.textMuted,
      marginBottom: r.ms(4),
    },
  }), [theme, r]);
}
