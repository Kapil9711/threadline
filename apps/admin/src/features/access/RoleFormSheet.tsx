import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Switch,
  Text,
  type TextInput,
  View,
} from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import type { Feature, PermissionAction, RbacRole, RolePermission } from '../../api/types';
import { ApiFeedback } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { Button } from '../../ui/Controls';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { usePreferences } from '../preferences/Provider';
import { CreateFeatureSheet } from './CreateFeatureSheet';
import { useCreateRole, useDeleteRole, useFeatures, useUpdateRole } from './queries';

const actionLabel = {
  read: 'permRead',
  create: 'permCreate',
  edit: 'permEdit',
  delete: 'permDelete',
} as const satisfies Record<PermissionAction, 'permRead' | 'permCreate' | 'permEdit' | 'permDelete'>;

type Props = {
  open: boolean;
  role: RbacRole | null;
  onClose: () => void;
  onCreated?: (role: RbacRole) => void;
};

function fullFeaturePermission(feature: Feature): RolePermission {
  return {
    featureKey: feature.key,
    read: feature.actions.includes('read'),
    create: feature.actions.includes('create'),
    edit: feature.actions.includes('edit'),
    delete: feature.actions.includes('delete'),
  };
}

function enabledActionCount(perm: RolePermission | undefined, actions: readonly PermissionAction[]): number {
  if (!perm) return 0;
  return actions.reduce((total, action) => total + (perm[action] ? 1 : 0), 0);
}

/**
 * Bottom sheet for creating, editing, or deleting an RBAC role with inline feature toggles
 * and a clean per-feature permission matrix.
 */
export function RoleFormSheet({ open, role, onClose, onCreated }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const { t } = usePreferences();
  const features = useFeatures();
  const create = useCreateRole();
  const update = useUpdateRole();
  const remove = useDeleteRole();

  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<Record<string, RolePermission>>({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [createFeatureOpen, setCreateFeatureOpen] = useState(false);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = create.isPending || update.isPending || remove.isPending;

  useEffect(() => {
    if (!open) {
      setCreateFeatureOpen(false);
      return;
    }
    create.reset();
    update.reset();
    remove.reset();
    setSubmitted(false);
    setConfirmDelete(false);
    setCreateFeatureOpen(false);

    if (role) {
      setName(role.name);
      const map: Record<string, RolePermission> = {};
      for (const item of role.permissions) {
        if (item.read || item.create || item.edit || item.delete) {
          map[item.featureKey] = { ...item };
        }
      }
      setPermissions(map);
    } else {
      setName('');
      const customerFeature = features.data?.find((f) => f.key === 'customers');
      setPermissions({
        customers: customerFeature
          ? fullFeaturePermission(customerFeature)
          : { featureKey: 'customers', read: true, create: true, edit: true, delete: true },
      });
    }
  }, [open, role, features.data, create.reset, update.reset, remove.reset]);

  const activeFeatures = useMemo(() => {
    const all = features.data ?? [];
    return [...all]
      .filter((feature) => feature.active)
      .sort((a, b) => a.tabOrder - b.tabOrder || a.name.localeCompare(b.name));
  }, [features.data]);

  const summary = useMemo(() => {
    let featureCount = 0;
    let actionCount = 0;
    for (const feature of activeFeatures) {
      const count = enabledActionCount(permissions[feature.key], feature.actions);
      if (count > 0) {
        featureCount += 1;
        actionCount += count;
      }
    }
    return { featureCount, actionCount };
  }, [activeFeatures, permissions]);

  function toggleFeatureEnabled(feature: Feature, nextEnabled: boolean) {
    setPermissions((prev) => {
      if (!nextEnabled) {
        const next = { ...prev };
        delete next[feature.key];
        return next;
      }
      return { ...prev, [feature.key]: fullFeaturePermission(feature) };
    });
  }

  function togglePermission(feature: Feature, action: PermissionAction) {
    setPermissions((prev) => {
      const current = prev[feature.key] ?? {
        featureKey: feature.key,
        read: false,
        create: false,
        edit: false,
        delete: false,
      };
      const updated = { ...current, [action]: !current[action] };
      if (!updated.read && !updated.create && !updated.edit && !updated.delete) {
        const next = { ...prev };
        delete next[feature.key];
        return next;
      }
      return { ...prev, [feature.key]: updated };
    });
  }

  function toggleFeatureAll(feature: Feature) {
    setPermissions((prev) => {
      const current = prev[feature.key];
      const allSelected = current ? feature.actions.every((action) => current[action]) : false;
      if (allSelected) {
        const next = { ...prev };
        delete next[feature.key];
        return next;
      }
      return { ...prev, [feature.key]: fullFeaturePermission(feature) };
    });
  }

  async function saveRole() {
    if (busy) return;
    setSubmitted(true);
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    const list = Object.values(permissions).filter((item) => item.read || item.create || item.edit || item.delete);
    try {
      if (role) {
        await update.mutateAsync({ id: role.id, input: { name: name.trim(), permissions: list } });
      } else {
        const created = await create.mutateAsync({ name: name.trim(), permissions: list });
        onCreated?.(created);
      }
      onClose();
    } catch {
      // Displayed via ApiFeedback
    }
  }

  async function confirmRemove() {
    if (!role || busy) return;
    try {
      await remove.mutateAsync(role.id);
      setConfirmDelete(false);
      onClose();
    } catch {
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <BottomSheet
        open={open && !createFeatureOpen}
        title={t(role ? 'editRole' : 'newRole')}
        onClose={() => { if (!busy) onClose(); }}
        dismissDisabled={busy}
        keyboardAvoiding
        footer={(
          <View style={styles.footerWrap}>
            <ApiFeedback error={create.error ?? update.error ?? remove.error} />
            <View style={styles.footerRow}>
              {role && (
                <View style={styles.footerButtonSlot}>
                  <Button kind="danger" icon="close" onPress={() => setConfirmDelete(true)} disabled={busy}>
                    {t('deleteAction')}
                  </Button>
                </View>
              )}
              <View style={styles.footerButtonSlot}>
                <Button icon="check" onPress={() => void saveRole()} disabled={busy}>
                  {t(busy ? 'saving' : 'saveRole')}
                </Button>
              </View>
            </View>
          </View>
        )}
      >
        <View style={styles.form}>
          <View style={styles.sectionCard}>
            <Field
              ref={nameRef}
              label={t('roleName')}
              value={name}
              onChangeText={(text) => {
                setName(text);
                create.reset();
                update.reset();
              }}
              placeholder="e.g. Store Manager"
              maxLength={60}
              error={submitted && !name.trim() ? t('requiredField') : undefined}
              editable={!busy}
            />

            <View style={styles.summaryStrip}>
              <View style={styles.summaryPill}>
                <Icon name="overview" size={14} tint={theme.colors.primary} />
                <Text style={styles.summaryPillText}>
                  {`${summary.featureCount} ${t('features').toLowerCase()}`}
                </Text>
              </View>
              <View style={styles.summaryPill}>
                <Icon name="check" size={14} tint={theme.colors.primary} />
                <Text style={styles.summaryPillText}>
                  {`${summary.actionCount} ${t('permissionsLabel').toLowerCase()}`}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('permissionsLabel')}</Text>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => setCreateFeatureOpen(true)}
              style={styles.addFeaturePill}
            >
              <Icon name="add" size={14} tint={theme.colors.primary} />
              <Text style={styles.addFeatureText}>{t('newFeature')}</Text>
            </Pressable>
          </View>

          {features.isLoading && activeFeatures.length === 0 ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={theme.colors.primary} />
            </View>
          ) : (
            <View style={styles.featuresList}>
              {activeFeatures.map((feature) => {
                const perm = permissions[feature.key];
                const activeCount = enabledActionCount(perm, feature.actions);
                const enabled = activeCount > 0;
                const allChecked = feature.actions.length > 0 && activeCount === feature.actions.length;

                return (
                  <View key={feature.id} style={styles.featureCard(enabled)}>
                    <View style={styles.featureHeader}>
                      <View style={styles.featureTitleWrap}>
                        <View style={styles.featureIconBadge(enabled)}>
                          <Icon
                            name={enabled ? 'check' : 'overview'}
                            size={14}
                            tint={enabled ? theme.colors.primary : theme.colors.textMuted}
                          />
                        </View>
                        <View style={styles.featureTextWrap}>
                          <Text numberOfLines={1} style={styles.featureTitle}>{feature.name}</Text>
                          <Text style={styles.featureMeta}>
                            {enabled ? `${activeCount}/${feature.actions.length}` : t('featureInactive')}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.featureControls}>
                        {enabled && (
                          <Pressable
                            accessibilityRole="button"
                            disabled={busy}
                            onPress={() => toggleFeatureAll(feature)}
                            style={styles.selectAllPill(allChecked)}
                          >
                            <Text style={styles.selectAllLabel(allChecked)}>
                              {t('selectAll')}
                            </Text>
                          </Pressable>
                        )}
                        <Switch
                          value={enabled}
                          onValueChange={(next) => toggleFeatureEnabled(feature, next)}
                          disabled={busy}
                          accessibilityLabel={feature.name}
                        />
                      </View>
                    </View>

                    {enabled && (
                      <View style={styles.actionsGrid}>
                        {feature.actions.map((action) => {
                          const checked = Boolean(perm?.[action]);
                          return (
                            <Pressable
                              key={action}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked }}
                              disabled={busy}
                              onPress={() => togglePermission(feature, action)}
                              style={styles.checkOption(checked)}
                            >
                              <View style={styles.checkbox(checked)}>
                                {checked && (
                                  <Icon
                                    name="check"
                                    size={12}
                                    tint={theme.isDark ? '#211820' : theme.colors.white}
                                  />
                                )}
                              </View>
                              <Text numberOfLines={1} style={styles.checkLabel(checked)}>
                                {t(actionLabel[action])}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <ConfirmModal
          open={open && !!role && confirmDelete}
          title={t('deleteRoleTitle')}
          message={role ? t('deleteRoleConfirm', { name: role.name }) : ''}
          confirmLabel={t('deleteAction')}
          busy={remove.isPending}
          onConfirm={() => void confirmRemove()}
          onCancel={() => setConfirmDelete(false)}
        />
        <LoadingModal
          open={busy}
          title={t(remove.isPending ? 'deletingRecordTitle' : 'savingChangesTitle')}
          message={t('pleaseWait')}
        />
      </BottomSheet>

      <CreateFeatureSheet
        open={open && createFeatureOpen}
        onCreated={(created) => {
          setPermissions((prev) => ({ ...prev, [created.key]: fullFeaturePermission(created) }));
        }}
        onClose={() => setCreateFeatureOpen(false)}
      />
    </>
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
      summaryStrip: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(8),
      },
      summaryPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(6),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(5),
        borderRadius: theme.tokens.radius.full,
        backgroundColor: theme.colors.blush,
      },
      summaryPillText: {
        fontSize: r.fs(12),
        fontWeight: '600',
        color: theme.colors.primary,
      },
      sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(8),
        paddingHorizontal: r.ms(2),
      },
      sectionTitle: {
        fontSize: r.fs(13),
        fontWeight: '700',
        letterSpacing: 0.4,
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
      },
      addFeatureBase: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(5),
        paddingHorizontal: r.ms(10),
        paddingVertical: r.ms(6),
        borderRadius: theme.tokens.radius.full,
        borderWidth: 1,
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.surface,
      },
      addFeatureText: {
        fontSize: r.fs(12),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      loadingBox: {
        paddingVertical: r.ms(24),
        alignItems: 'center',
        justifyContent: 'center',
      },
      featuresList: { gap: r.ms(10) },
      featureCardBase: {
        borderRadius: r.ms(16),
        borderWidth: 1,
        padding: r.ms(12),
        gap: r.ms(10),
      },
      featureHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(8),
      },
      featureTitleWrap: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      featureIconBadgeBase: {
        width: r.ms(30),
        height: r.ms(30),
        borderRadius: r.ms(10),
        alignItems: 'center',
        justifyContent: 'center',
      },
      featureTextWrap: {
        flex: 1,
        minWidth: 0,
        gap: r.ms(1),
      },
      featureTitle: {
        fontSize: r.fs(14.5),
        fontWeight: '700',
        color: theme.colors.text,
      },
      featureMeta: {
        fontSize: r.fs(11.5),
        fontWeight: '500',
        color: theme.colors.textMuted,
      },
      featureControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
      },
      selectAllBase: {
        paddingHorizontal: r.ms(9),
        paddingVertical: r.ms(5),
        borderRadius: theme.tokens.radius.full,
        borderWidth: 1,
      },
      actionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: r.ms(8),
      },
      checkOptionBase: {
        flexGrow: 1,
        flexBasis: '46%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        paddingHorizontal: r.ms(11),
        paddingVertical: r.ms(9),
        borderRadius: r.ms(12),
        borderWidth: 1,
      },
      checkboxBase: {
        width: r.ms(19),
        height: r.ms(19),
        borderRadius: r.ms(6),
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
      },
      footerWrap: {
        gap: r.ms(8),
      },
      footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      footerButtonSlot: {
        flex: 1,
      },
      pressed: { opacity: 0.8 },
    });

    return {
      form: sheet.form,
      sectionCard: sheet.sectionCard,
      summaryStrip: sheet.summaryStrip,
      summaryPill: sheet.summaryPill,
      summaryPillText: sheet.summaryPillText,
      sectionHeader: sheet.sectionHeader,
      sectionTitle: sheet.sectionTitle,
      addFeaturePill: ({ pressed }: PressableStateCallbackType) => [sheet.addFeatureBase, pressed && sheet.pressed],
      addFeatureText: sheet.addFeatureText,
      loadingBox: sheet.loadingBox,
      featuresList: sheet.featuresList,
      featureCard: (enabled: boolean) => [
        sheet.featureCardBase,
        {
          borderColor: enabled ? theme.colors.primary : theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
      ],
      featureHeader: sheet.featureHeader,
      featureTitleWrap: sheet.featureTitleWrap,
      featureIconBadge: (enabled: boolean) => [
        sheet.featureIconBadgeBase,
        { backgroundColor: enabled ? theme.colors.blush : theme.colors.background },
      ],
      featureTextWrap: sheet.featureTextWrap,
      featureTitle: sheet.featureTitle,
      featureMeta: sheet.featureMeta,
      featureControls: sheet.featureControls,
      selectAllPill: (allChecked: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectAllBase,
        {
          borderColor: allChecked ? theme.colors.primary : theme.colors.border,
          backgroundColor: allChecked ? theme.colors.blush : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      selectAllLabel: (allChecked: boolean) => ({
        fontSize: r.fs(11.5),
        fontWeight: '600' as const,
        color: allChecked ? theme.colors.primary : theme.colors.textMuted,
      }),
      actionsGrid: sheet.actionsGrid,
      checkOption: (checked: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.checkOptionBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.blush : theme.colors.background,
        },
        pressed && sheet.pressed,
      ],
      checkbox: (checked: boolean) => [
        sheet.checkboxBase,
        {
          borderColor: checked ? theme.colors.primary : theme.colors.border,
          backgroundColor: checked ? theme.colors.primary : theme.colors.surface,
        },
      ],
      checkLabel: (checked: boolean) => ({
        fontSize: r.fs(13),
        fontWeight: checked ? ('700' as const) : ('500' as const),
        color: checked ? theme.colors.primary : theme.colors.text,
      }),
      footerWrap: sheet.footerWrap,
      footerRow: sheet.footerRow,
      footerButtonSlot: sheet.footerButtonSlot,
    };
  }, [theme, r]);
}
