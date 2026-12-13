import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateSignIn } from '../src/features/auth/validation.ts';
import { buildClientUpdateInput, validateClientEdit } from '../src/features/access/client-form.ts';
import { advanceWelcome, welcomeSteps } from '../src/features/onboarding/steps.ts';
import { messages, translate } from '../src/features/preferences/messages.ts';
import { createPreferenceWriter, readPreferences } from '../src/features/preferences/model.ts';

test('Hindi device locale is used by default and unsupported locales fall back to English', () => {
  assert.deepEqual(readPreferences(null, 'hi-IN'), { language: 'hi', welcomeComplete: false, themeMode: 'light' });
  assert.deepEqual(readPreferences(null, 'de-DE'), { language: 'en', welcomeComplete: false, themeMode: 'light' });
});

test('saved language overrides the locale and completed onboarding is restored', () => {
  assert.deepEqual(readPreferences('{"language":"en","welcomeComplete":true,"themeMode":"dark"}', 'hi-IN'), {
    language: 'en', welcomeComplete: true, themeMode: 'dark',
  });
});

test('invalid storage falls back to safe defaults', () => {
  for (const bad of ['null', '{', '3', '{"language":"xx","welcomeComplete":"true"}']) {
    assert.deepEqual(readPreferences(bad, 'en-IN'), { language: 'en', welcomeComplete: false, themeMode: 'light' });
  }
});

test('rapid preference writes stay ordered and a failure does not block later writes', async () => {
  const values: unknown[] = [];
  const write = createPreferenceWriter(async (value) => {
    const next = JSON.parse(value);
    values.push(next);
    if (next.language === 'hi' && !next.welcomeComplete) throw new Error('Storage unavailable');
  });
  const first = write({ language: 'hi', welcomeComplete: false });
  const second = write({ language: 'hi', welcomeComplete: true });
  await assert.rejects(first, /Storage unavailable/);
  await second;
  assert.deepEqual(values, [{ language: 'hi', welcomeComplete: false }, { language: 'hi', welcomeComplete: true }]);
});

test('both catalogs contain all starter strings and interpolate onboarding progress', () => {
  assert.deepEqual(Object.keys(messages.hi).sort(), Object.keys(messages.en).sort());
  for (const value of Object.values(messages.hi)) assert.ok(value.trim().length > 0);
  assert.equal(translate('en', 'progress', { current: 2, total: 3 }), 'Step 2 of 3');
  assert.equal(translate('hi', 'progress', { current: 2, total: 3 }), 'चरण 2 / 3');
  for (const step of welcomeSteps) assert.notEqual(translate('hi', step.title), translate('en', step.title));
});

test('onboarding ends only after the third step', () => {
  assert.equal(advanceWelcome(0), 1);
  assert.equal(advanceWelcome(1), 2);
  assert.equal(advanceWelcome(2), null);
});

test('sign-in validates email and password without trimming the password', () => {
  assert.deepEqual(validateSignIn(' owner@example.com ', ' secret '), { email: false, password: false });
  assert.deepEqual(validateSignIn('invalid', ''), { email: true, password: true });
});

test('admin root layout defaults ThemeProvider to light colorScheme rather than system', () => {
  const layoutSource = readFileSync(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(layoutSource, /<ThemeProvider[\s\S]*?colorScheme="light"/);
});

test('client edit form trims email and password, omits blank password, and validates trimmed length', () => {
  const base = {
    name: '  Asha Tailors  ',
    labelName: '  Main Branch  ',
    mobileNumber: '  9876543210  ',
    email: '  Asha@Example.com  ',
    password: '   ',
    roleId: 'role-1',
  };
  assert.equal(validateClientEdit(base).firstInvalidField, null);
  assert.deepEqual(buildClientUpdateInput(base), {
    name: 'Asha Tailors',
    labelName: 'Main Branch',
    mobileNumber: '9876543210',
    email: 'asha@example.com',
    roleId: 'role-1',
  });

  const shortPassword = validateClientEdit({ ...base, password: '  1234567  ' });
  assert.equal(shortPassword.passwordInvalid, true);
  assert.equal(shortPassword.firstInvalidField, 'password');

  for (const invalidMobile of ['123456789', '12345678901', '+919876543210', '98765 43210']) {
    const mobileCheck = validateClientEdit({ ...base, mobileNumber: invalidMobile });
    assert.equal(mobileCheck.mobileInvalid, true);
    assert.equal(mobileCheck.firstInvalidField, 'mobileNumber');
  }

  const validPassword = { ...base, password: '  secret123  ' };
  assert.equal(validateClientEdit(validPassword).firstInvalidField, null);
  assert.equal(buildClientUpdateInput(validPassword).password, 'secret123');
});

test('BottomSheet enables KeyboardAvoidingView on both iOS and Android when keyboardAvoiding is true', () => {
  const sheetSource = readFileSync(new URL('../src/ui/BottomSheet.tsx', import.meta.url), 'utf8');
  assert.match(sheetSource, /\{keyboardAvoiding\s*\?\s*<KeyboardAvoidingView/);
  assert.match(sheetSource, /Math\.abs\(prev - next\) < 1 \? prev : next/);
});

test('client creation shows SuccessModal with client created successfully message', () => {
  assert.equal(messages.en.clientSaved, 'Client created successfully.');
  const newClientSource = readFileSync(new URL('../src/app/(shop)/clients/new.tsx', import.meta.url), 'utf8');
  assert.match(newClientSource, /<SuccessModal[\s\S]*?title=\{t\('clientSaved'\)\}/);
  assert.match(newClientSource, /<ShopScreen[\s\S]*?hasInputs/);
  assert.doesNotMatch(newClientSource, /t\('cancel'\)/);

  const screenSource = readFileSync(new URL('../src/ui/Screen.tsx', import.meta.url), 'utf8');
  assert.match(screenSource, /\{keyboardAvoiding\s*\?\s*<KeyboardAvoidingView/);
});

test('customer approval screen and navigation links are configured', () => {
  const approveSource = readFileSync(new URL('../src/app/(shop)/customers/approve.tsx', import.meta.url), 'utf8');
  assert.match(approveSource, /useInfiniteCustomers\(appliedQuery,\s*true,\s*false\)/);
  assert.match(approveSource, /verified:\s*true/);
  assert.match(approveSource, /name="phone"/);
  assert.match(approveSource, /emptyIconBadge/);

  const addSheetSource = readFileSync(new URL('../src/features/customers/AddCustomerSheet.tsx', import.meta.url), 'utf8');
  assert.match(addSheetSource, /verified:\s*true/);
  assert.match(addSheetSource, /<Switch/);

  const addScreenSource = readFileSync(new URL('../src/app/(shop)/customers/new.tsx', import.meta.url), 'utf8');
  assert.match(addScreenSource, /verified:\s*true/);
  assert.match(addScreenSource, /<Switch/);

  const navSource = readFileSync(new URL('../src/ui/ShopNavigation.tsx', import.meta.url), 'utf8');
  assert.match(navSource, /customFeatureNavItems\(/);
  assert.match(navSource, /featureItems\.map\(/);
});

test('OrderDetailsSheet shows SuccessModal and closes sheet when order is updated', () => {
  assert.equal(messages.en.orderUpdated, 'Order updated successfully.');
  const detailsSource = readFileSync(new URL('../src/features/orders/OrderDetailsSheet.tsx', import.meta.url), 'utf8');
  assert.match(detailsSource, /setOrderUpdatedSuccess\(record\.orderNumber\);\s*onClose\(\)/);
  assert.match(detailsSource, /<SuccessModal[\s\S]*?title=\{t\('orderUpdated'\)\}/);
});

test('AddClientSheet is wired into clients and password Field supports show/hide toggle', () => {
  const clientsIndexSource = readFileSync(new URL('../src/app/(shop)/clients/index.tsx', import.meta.url), 'utf8');
  assert.match(clientsIndexSource, /<AddClientSheet/);
  assert.match(clientsIndexSource, /<EditClientSheet/);

  const shopSource = readFileSync(new URL('../src/ui/Shop.tsx', import.meta.url), 'utf8');
  assert.match(shopSource, /name=\{revealed \? 'eyeOff' : 'eye'\}/);
});
