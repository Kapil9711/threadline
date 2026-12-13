import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateSignIn } from '../src/features/auth/validation.ts';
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
