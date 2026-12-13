import { useRouter } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View, type TextInput } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useCreateClient, useRoles } from '../../../features/access/queries';
import { validateSignIn } from '../../../features/auth/validation';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, EmptyState, LoadingRows, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { AdminOnly, Field, Panel, ShopScreen } from '../../../ui/Shop';

export default function NewClientRoute() {
  return <AdminOnly><NewClientScreen /></AdminOnly>;
}

function NewClientScreen() {
  const styles = useStyles();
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
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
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
    if (!roleId) return setRoleMenuOpen(true);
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
      <Button kind="secondary" disabled={create.isPending} onPress={() => setRoleMenuOpen(!roleMenuOpen)}>
        {selectedRole?.name ?? t('selectRole')} ▾
      </Button>
      {submitted && !roleId && <Text accessibilityRole="alert" style={styles.error}>{t('requiredField')}</Text>}
      {roleMenuOpen && <>
        {roles.isPending && !roles.data && <LoadingRows count={2} />}
        {roles.data && !roles.data.length && <View style={styles.emptyRole}>
          <EmptyState>{t('noRoles')}</EmptyState>
          <Button kind="secondary" onPress={() => router.push('/roles')}>{t('newRole')}</Button>
        </View>}
        <View style={styles.roleOptions}>
          {roles.data?.map((item) => (
            <Button key={item.id} kind="secondary" selected={item.id === roleId} disabled={create.isPending}
              onPress={() => { setRoleId(item.id); setRoleMenuOpen(false); create.reset(); }}>
              {item.name}
            </Button>
          ))}
        </View>
      </>}
      <ApiFeedback error={create.error} />
      <Button onPress={() => void submit()} disabled={create.isPending}>{t(create.isPending ? 'saving' : 'save')}</Button>
      <Button kind="quiet" style={styles.quiet} disabled={create.isPending}
        onPress={() => router.canGoBack() ? router.back() : router.replace('/clients')}>{t('cancel')}</Button>
    </Panel>}
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      roleOptions: { flexWrap: 'wrap' },
      quiet: { alignSelf: 'flex-start' },
    });
    return {
      label: [theme.styles.Text, theme.styles.text.strong],
      error: theme.styles.text.danger,
      roleOptions: [theme.styles.row, theme.styles.g2, sheet.roleOptions],
      emptyRole: theme.styles.g2,
      quiet: sheet.quiet,
    };
  }, [theme]);
}
