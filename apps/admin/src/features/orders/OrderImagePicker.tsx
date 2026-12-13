import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Image, Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { Icon } from '../../ui/Icon';
import { usePreferences } from '../preferences/Provider';

type Props = {
  value: string;
  disabled?: boolean;
  onChange: (thumbnailDataUri: string) => void;
};

const THUMBNAIL_WIDTH = 280;
const THUMBNAIL_QUALITY = 0.55;
const MAX_DATA_URI_LENGTH = 155_000;

async function toCompressedThumbnail(uri: string): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: THUMBNAIL_WIDTH } }],
    { compress: THUMBNAIL_QUALITY, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );
  if (!result.base64) throw new Error('Missing base64 output');
  const dataUri = `data:image/jpeg;base64,${result.base64}`;
  if (dataUri.length <= MAX_DATA_URI_LENGTH) return dataUri;

  // Fallback tighter compression if image has very high texture/detail
  const smaller = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 200 } }],
    { compress: 0.4, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );
  if (!smaller.base64) throw new Error('Missing base64 output');
  return `data:image/jpeg;base64,${smaller.base64}`;
}

/**
 * Compact order photo selector that resizes and compresses images to a small JPEG thumbnail
 * before storing them directly in MongoDB.
 */
export function OrderImagePicker({ value, disabled, onChange }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(source: 'camera' | 'gallery') {
    if (disabled || processing) return;
    setError(null);
    setProcessing(true);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
        const picked = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
        if (!picked.canceled && picked.assets[0]?.uri) {
          onChange(await toCompressedThumbnail(picked.assets[0].uri));
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return;
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
        if (!picked.canceled && picked.assets[0]?.uri) {
          onChange(await toCompressedThumbnail(picked.assets[0].uri));
        }
      }
    } catch {
      setError(t('photoCompressionError'));
    } finally {
      setProcessing(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t('orderPhoto')}</Text>
      <View style={styles.row}>
        {value ? (
          <Image source={{ uri: value }} style={styles.preview} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Icon name="orders" size={22} tint={theme.colors.textMuted} />
          </View>
        )}
        <View style={styles.actions}>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || processing}
              onPress={() => void pick('gallery')}
              style={styles.chipButton}
            >
              <Text style={styles.chipText}>{value ? t('changeOrderPhoto') : t('chooseFromGallery')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={disabled || processing}
              onPress={() => void pick('camera')}
              style={styles.chipButton}
            >
              <Text style={styles.chipText}>{t('takePhoto')}</Text>
            </Pressable>
          </View>
          {!!value && (
            <Pressable
              accessibilityRole="button"
              disabled={disabled || processing}
              onPress={() => onChange('')}
              style={styles.removeButton}
            >
              <Icon name="close" size={14} tint={theme.colors.danger} />
              <Text style={styles.removeText}>{t('removeOrderPhoto')}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      wrap: { gap: r.ms(6) },
      label: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
        padding: r.ms(10),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      preview: {
        width: r.ms(64),
        height: r.ms(64),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.blush,
      },
      placeholder: {
        width: r.ms(64),
        height: r.ms(64),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      },
      actions: { flex: 1, gap: r.ms(8) },
      actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: r.ms(8) },
      chipBase: {
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(10),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      chipText: { fontSize: r.fs(12.5), fontWeight: '600', color: theme.colors.text },
      removeBase: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(4),
        paddingVertical: r.ms(2),
      },
      removeText: { fontSize: r.fs(12), fontWeight: '600', color: theme.colors.danger },
      pressed: { opacity: 0.78 },
      error: { fontSize: r.fs(12), fontWeight: '600', color: theme.colors.danger },
    });

    return {
      wrap: sheet.wrap,
      label: sheet.label,
      row: sheet.row,
      preview: sheet.preview,
      placeholder: sheet.placeholder,
      actions: sheet.actions,
      actionRow: sheet.actionRow,
      chipButton: ({ pressed }: PressableStateCallbackType) => [sheet.chipBase, pressed && sheet.pressed],
      chipText: sheet.chipText,
      removeButton: ({ pressed }: PressableStateCallbackType) => [sheet.removeBase, pressed && sheet.pressed],
      removeText: sheet.removeText,
      error: sheet.error,
    };
  }, [theme, r]);
}
