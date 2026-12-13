import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useCreateFeature, useDeleteFeature, useFeatures } from '../../../features/access/queries';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Panel, ShopScreen } from '../../../ui/Shop';

export default function FeaturesRoute() {
  return <AdminOnly><FeaturesScreen /></AdminOnly>;
}

function FeaturesScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { t } = usePreferences();
  const features = useFeatures();
  const create = useCreateFeature();
  const remove = useDeleteFeature();
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function submit() {
    setSubmitted(true);
    if (!name.trim()) return;
    try {
      await create.mutateAsync({ name: name.trim(), ...(key.trim() ? { key: key.trim() } : {}) });
      setName('');
      setKey('');
      setSubmitted(false);
    } catch {
      // Displayed via create.error
    }
  }

  return <ShopScreen title={t('features')} subtitle={t('featuresHelp')} compact hasInputs
    onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')}
    backDisabled={create.isPending || remove.isPending}>
    <Panel>
      <Text style={styles.sectionTitle}>{t('newFeature')}</Text>
      <Field label={t('featureName')} value={name} onChangeText={(v) => { setName(v); create.reset(); }} maxLength={60}
        error={submitted && !name.trim() ? t('requiredField') : undefined} editable={!create.isPending} />
      <Field label={t('featureKey')} value={key} onChangeText={(v) => { setKey(v); create.reset(); }} maxLength={40}
        autoCapitalize="none" autoCorrect={false}
        error={hasServerFieldError(create.error, 'key') ? t('requestInvalid') : undefined} editable={!create.isPending} />
      <ApiFeedback error={create.error} />
      {create.isSuccess && <EmptyState>{t('featureSaved')}</EmptyState>}
      <Button onPress={() => void submit()} disabled={create.isPending}>
        {t(create.isPending ? 'saving' : 'createFeature')}
      </Button>
    </Panel>

    <ApiFeedback error={features.error ?? remove.error} retry={() => void features.refetch()} />
    {features.isPending && !features.data && <LoadingRows count={3} />}
    {features.data?.map((feature) => (
      <Panel key={feature.id}>
        <View style={styles.row}>
          <View style={styles.info}>
            <Text style={styles.sectionTitle}>{feature.name}</Text>
            <Text style={styles.meta}>{feature.key} · {feature.actions.join(', ')}</Text>
          </View>
          {feature.builtIn ? <Text style={styles.meta}>{t('builtIn')}</Text> : (
            <Button kind="quiet" disabled={remove.isPending} onPress={() => void remove.mutateAsync(feature.id)}>
              {t('deleteAction')}
            </Button>
          )}
        </View>
      </Panel>
    ))}
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      row: { flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
      info: { flexGrow: 1, flexShrink: 1 },
    });
    return {
      sectionTitle: [theme.styles.Text, theme.styles.text.strong],
      meta: [theme.styles.Text, theme.styles.text.muted],
      row: [theme.styles.row, theme.styles.g2, sheet.row],
      info: [theme.styles.g1, sheet.info],
    };
  }, [theme]);
}
