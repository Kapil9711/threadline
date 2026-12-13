import { useRouter } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View, type TextInput } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { RoleFormSheet } from '../../../features/access/RoleFormSheet';
import { RolePickerSheet } from '../../../features/access/RolePickerSheet';
import { useCreateClient, useRoles } from '../../../features/access/queries';
import { validateSignIn } from '../../../features/auth/validation';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { AdminOnly, Field, Panel, ShopScreen } from '../../../ui/Shop';

export default function NewClientRoute() {
  return <AdminOnly><NewClientScreen /></AdminOnly>;
}

function NewClientScreen() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const { t } = usePreferences();
  const roles = useRoles();
  const create = useCreateClient();
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [labelName, setLabelName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [roleSheetMode, setRoleSheetMode] = useState<'closed' | 'pick' | 'create'>('closed');
  const [submitted, setSubmitted] = useState(false);

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const mobileRef = useRef<ComponentRef<typeof TextInput>>(null);
  const labelRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const selectedRole = roles.data?.find((item) => item.id === roleId);
  const emailError = validateSignIn(email, password).email;

  async function submit() {
    setSubmitted(true);
    if (!name.trim()) return nameRef.current?.focus();
    if (mobileNumber.trim().length < 7) return mobileRef.current?.focus();
    if (!labelName.trim()) return labelRef.current?.focus();
    if (emailError) return emailRef.current?.focus();
    if (password.length < 8) return passwordRef.current?.focus();
    if (!roleId) return setRoleSheetMode('pick');
    try {
      await create.mutateAsync({
        name: name.trim(),
        mobileNumber: mobileNumber.trim(),
        labelName: labelName.trim(),
        email: email.trim().toLowerCase(),
        password,
        roleId,
      });
    } catch {
      // Displayed via create.error
    }
  }

  return <ShopScreen title={t('newClient')} subtitle={t('clientsHelp')} compact hasInputs
    onBack={() => router.canGoBack() ? router.back() : router.replace('/clients')} backDisabled={create.isPending}>
    {create.isSuccess ? <>
      <EmptyState>{t('clientSaved')}</EmptyState>
      <Button onPress={() => router.replace('/clients')}>{t('clients')}</Button>
    </> : <Panel>
      <Field ref={nameRef} label={t('customerName')} value={name} onChangeText={(v) => { setName(v); create.reset(); }}
        maxLength={120} error={submitted && !name.trim() ? t('requiredField') : undefined} editable={!create.isPending} />
      <Field ref={mobileRef} label={t('mobileNumber')} value={mobileNumber} onChangeText={(v) => { setMobileNumber(v); create.reset(); }}
        keyboardType="phone-pad" maxLength={32}
        error={(submitted && mobileNumber.trim().length < 7) || hasServerFieldError(create.error, 'mobileNumber') ? t('invalidPhone') : undefined}
        editable={!create.isPending} />
      <Field ref={labelRef} label={t('labelName')} value={labelName} onChangeText={(v) => { setLabelName(v); create.reset(); }}
        maxLength={80} error={submitted && !labelName.trim() ? t('requiredField') : undefined} editable={!create.isPending} />
      <Field ref={emailRef} label={t('email')} value={email} onChangeText={(v) => { setEmail(v); create.reset(); }}
        keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254}
        error={(submitted && emailError) || hasServerFieldError(create.error, 'email') ? t('invalidEmail') : undefined}
        editable={!create.isPending} />
      <Field ref={passwordRef} label={t('password')} value={password} onChangeText={(v) => { setPassword(v); create.reset(); }}
        secureTextEntry maxLength={128}
        error={(submitted && password.length < 8) || hasServerFieldError(create.error, 'password') ? t('passwordMin8') : undefined}
        editable={!create.isPending} />

      <Text style={styles.label}>{t('selectRole')}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={create.isPending}
        onPress={() => setRoleSheetMode('pick')}
        style={styles.selector(submitted && !roleId)}
      >
        <Text numberOfLines={1} style={selectedRole ? styles.selectorValue : styles.selectorPlaceholder}>
          {selectedRole?.name ?? t('selectRole')}
        </Text>
        <Icon name="chevronDown" size={16} tint={theme.colors.textMuted} />
      </Pressable>
      {submitted && !roleId && <Text accessibilityRole="alert" style={styles.error}>{t('requiredField')}</Text>}
      <ApiFeedback error={create.error} />
      <Button onPress={() => void submit()} disabled={create.isPending}>{t(create.isPending ? 'saving' : 'save')}</Button>
      <Button kind="quiet" style={styles.quiet} disabled={create.isPending}
        onPress={() => router.canGoBack() ? router.back() : router.replace('/clients')}>{t('cancel')}</Button>
    </Panel>}
    <RolePickerSheet
      open={roleSheetMode === 'pick'}
      selectedRoleId={roleId}
      onSelect={(role) => {
        setRoleId(role.id);
        setRoleSheetMode('closed');
        create.reset();
      }}
      onCreateRole={() => setRoleSheetMode('create')}
      onClose={() => setRoleSheetMode('closed')}
    />
    <RoleFormSheet
      open={roleSheetMode === 'create'}
      role={null}
      onCreated={(created) => {
        setRoleId(created.id);
        create.reset();
        setRoleSheetMode('closed');
      }}
      onClose={() => setRoleSheetMode((current) => (current === 'create' ? 'pick' : 'closed'))}
    />
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      quiet: { alignSelf: 'flex-start' },
      selectorBase: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 46,
        paddingHorizontal: r.ms(14),
        paddingVertical: r.ms(10),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
      },
      selectorValue: { fontSize: r.fs(14), fontWeight: '600', color: theme.colors.text, flex: 1 },
      selectorPlaceholder: { fontSize: r.fs(14), color: theme.colors.textMuted, flex: 1 },
      pressed: { opacity: 0.82 },
    });
    return {
      label: [theme.styles.Text, theme.styles.text.strong],
      error: theme.styles.text.danger,
      quiet: sheet.quiet,
      selector: (hasError: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: hasError ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
      selectorValue: sheet.selectorValue,
      selectorPlaceholder: sheet.selectorPlaceholder,
    };
  }, [theme, r]);
}
