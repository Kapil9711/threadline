import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { useCreateFeature } from './queries';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (feature: Feature) => void;
};

/**
 * Bottom sheet for creating a custom RBAC feature.
 */
export function CreateFeatureSheet({ open, onClose, onCreated }: Props) {
  const styles = useStyles();
  const { t } = usePreferences();
  const create = useCreateFeature();
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!open) return;
    create.reset();
    setName('');
    setKey('');
    setSubmitted(false);
  }, [open, create.reset]);

  async function submit() {
    if (create.isPending) return;
    setSubmitted(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    try {
      const created = await create.mutateAsync({
        name: name.trim(),
        ...(key.trim() ? { key: key.trim() } : {}),
      });
      onCreated?.(created);
      onClose();
    } catch {
      // Displayed via ApiFeedback
    }
  }

  return (
    <BottomSheet
      open={open}
      title={t('newFeature')}
      onClose={() => { if (!create.isPending) onClose(); }}
      dismissDisabled={create.isPending}
      keyboardAvoiding
    >
      <View style={styles.form}>
        <Field
          ref={nameRef}
          label={t('featureName')}
          value={name}
          onChangeText={(text) => { setName(text); create.reset(); }}
          maxLength={60}
          error={submitted && !name.trim() ? t('requiredField') : undefined}
          editable={!create.isPending}
        />
        <Field
          label={t('featureKey')}
          value={key}
          onChangeText={(text) => { setKey(text); create.reset(); }}
          maxLength={40}
          autoCapitalize="none"
          autoCorrect={false}
          error={hasServerFieldError(create.error, 'key') ? t('requestInvalid') : undefined}
          editable={!create.isPending}
        />
        <ApiFeedback error={create.error} />
        <Button icon="check" onPress={() => void submit()} disabled={create.isPending}>
          {t(create.isPending ? 'saving' : 'createFeature')}
        </Button>
      </View>
      <LoadingModal open={create.isPending} title={t('savingChangesTitle')} message={t('pleaseWait')} />
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => StyleSheet.create({
    form: { gap: r.ms(12) },
  }), [r]);
}
