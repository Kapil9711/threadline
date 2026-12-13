import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature } from '../../api/types';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { useCreateFeature, useUpdateFeature } from './queries';

type Props = {
  open: boolean;
  feature?: Feature | null;
  onClose: () => void;
  onCreated?: (feature: Feature) => void;
};

/**
 * Bottom sheet for creating or editing an RBAC feature, including active state,
 * bottom-tab visibility, and left-to-right tab position.
 */
export function CreateFeatureSheet({ open, feature, onClose, onCreated }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const create = useCreateFeature();
  const update = useUpdateFeature();
  const busy = create.isPending || update.isPending;

  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [active, setActive] = useState(true);
  const [showInBottomTab, setShowInBottomTab] = useState(false);
  const [tabOrderText, setTabOrderText] = useState('0');
  const [submitted, setSubmitted] = useState(false);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!open) return;
    create.reset();
    update.reset();
    setSubmitted(false);
    if (feature) {
      setName(feature.name);
      setKey(feature.key);
      setActive(feature.active);
      setShowInBottomTab(feature.showInBottomTab);
      setTabOrderText(String(feature.tabOrder));
    } else {
      setName('');
      setKey('');
      setActive(true);
      setShowInBottomTab(false);
      setTabOrderText('0');
    }
  }, [open, feature, create.reset, update.reset]);

  const parsedOrder = Number.parseInt(tabOrderText.trim() || '0', 10);
  const tabOrder = Number.isFinite(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0;

  async function submit() {
    if (busy) return;
    setSubmitted(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    try {
      if (feature) {
        await update.mutateAsync({
          id: feature.id,
          input: {
            name: name.trim(),
            active,
            showInBottomTab,
            tabOrder,
          },
        });
      } else {
        const created = await create.mutateAsync({
          name: name.trim(),
          ...(key.trim() ? { key: key.trim() } : {}),
          active,
          showInBottomTab,
          tabOrder,
        });
        onCreated?.(created);
      }
      onClose();
    } catch {
      // Displayed via ApiFeedback
    }
  }

  return (
    <BottomSheet
      open={open}
      title={t(feature ? 'editFeature' : 'newFeature')}
      onClose={() => { if (!busy) onClose(); }}
      dismissDisabled={busy}
      keyboardAvoiding
      footer={(
        <View style={styles.footerWrap}>
          <ApiFeedback error={update.error ?? create.error} />
          <Button icon="check" onPress={() => void submit()} disabled={busy}>
            {t(busy ? 'saving' : feature ? 'save' : 'createFeature')}
          </Button>
        </View>
      )}
    >
      <View style={styles.form}>
        <View style={styles.sectionCard}>
          <Field
            ref={nameRef}
            label={t('featureName')}
            value={name}
            onChangeText={(text) => { setName(text); create.reset(); update.reset(); }}
            placeholder="e.g. Daily Reports"
            maxLength={60}
            error={submitted && !name.trim() ? t('requiredField') : undefined}
            editable={!busy}
          />
          <Field
            label={t('featureKey')}
            value={key}
            onChangeText={(text) => { setKey(text); create.reset(); update.reset(); }}
            placeholder="e.g. daily_reports"
            maxLength={40}
            autoCapitalize="none"
            autoCorrect={false}
            error={hasServerFieldError(create.error, 'key') ? t('requestInvalid') : undefined}
            editable={!feature && !busy}
          />
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.switchRow}>
            <View style={styles.switchLeft}>
              <View style={styles.switchIconBadge(active)}>
                <Icon
                  name={active ? 'check' : 'overview'}
                  size={15}
                  tint={active ? theme.colors.primary : theme.colors.textMuted}
                />
              </View>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>{t('featureActive')}</Text>
                <Text style={styles.switchHelp}>{t('featureActiveHelp')}</Text>
              </View>
            </View>
            <Switch
              value={active}
              onValueChange={(next) => { setActive(next); create.reset(); update.reset(); }}
              disabled={busy}
              accessibilityLabel={t('featureActive')}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={styles.switchLeft}>
              <View style={styles.switchIconBadge(showInBottomTab)}>
                <Icon
                  name="overview"
                  size={15}
                  tint={showInBottomTab ? theme.colors.primary : theme.colors.textMuted}
                />
              </View>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>{t('showInBottomTab')}</Text>
                <Text style={styles.switchHelp}>{t('showInBottomTabHelp')}</Text>
              </View>
            </View>
            <Switch
              value={showInBottomTab}
              onValueChange={(next) => { setShowInBottomTab(next); create.reset(); update.reset(); }}
              disabled={busy}
              accessibilityLabel={t('showInBottomTab')}
            />
          </View>

          {showInBottomTab && (
            <Field
              label={t('tabPosition')}
              value={tabOrderText}
              onChangeText={(text) => { setTabOrderText(text.replace(/\D/g, '').slice(0, 3)); create.reset(); update.reset(); }}
              placeholder="0"
              keyboardType="number-pad"
              maxLength={3}
              editable={!busy}
            />
          )}
        </View>
      </View>
      <LoadingModal open={busy} title={t('savingChangesTitle')} message={t('pleaseWait')} />
    </BottomSheet>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      form: { gap: r.ms(14) },
      sectionCard: {
        borderRadius: r.ms(18),
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        padding: r.ms(14),
        gap: r.ms(12),
      },
      switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(12),
      },
      switchLeft: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      switchIconBadgeBase: {
        width: r.ms(32),
        height: r.ms(32),
        borderRadius: r.ms(10),
        alignItems: 'center',
        justifyContent: 'center',
      },
      switchCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      switchTitle: { fontSize: r.fs(14), fontWeight: '700', color: theme.colors.text },
      switchHelp: { fontSize: r.fs(11.5), color: theme.colors.textMuted, lineHeight: r.fs(16) },
      divider: {
        height: 1,
        backgroundColor: theme.colors.border,
      },
      footerWrap: { gap: r.ms(8) },
    });

    return {
      form: sheet.form,
      sectionCard: sheet.sectionCard,
      switchRow: sheet.switchRow,
      switchLeft: sheet.switchLeft,
      switchIconBadge: (enabled: boolean) => [
        sheet.switchIconBadgeBase,
        { backgroundColor: enabled ? theme.colors.blush : theme.colors.background },
      ],
      switchCopy: sheet.switchCopy,
      switchTitle: sheet.switchTitle,
      switchHelp: sheet.switchHelp,
      divider: sheet.divider,
      footerWrap: sheet.footerWrap,
    };
  }, [theme, r]);
}
