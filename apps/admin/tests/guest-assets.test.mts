import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatDueDate, guestCustomers, guestOrders } from '../src/features/guest/preview.ts';
import { formattingLocales, translate } from '../src/features/preferences/messages.ts';

test('the guest overview has unique demo records and every order links to a demo customer', () => {
  const customers = new Set(guestCustomers.map((customer) => customer.id));
  assert.equal(customers.size, guestCustomers.length);
  assert.equal(new Set(guestOrders.map((order) => order.id)).size, guestOrders.length);
  for (const order of guestOrders) {
    assert.ok(customers.has(order.customerId));
    assert.match(order.dueDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isFinite(Date.parse(order.dueDate)));
    assert.ok(translate('en', order.status));
    assert.match(translate('hi', order.status), /[\u0900-\u097F]/);
  }
});

test('guest entry and due dates are localized and a promised date stays on its calendar day', () => {
  const day = guestOrders[0].dueDate;
  assert.match(formatDueDate(day, formattingLocales.en), /\b14\b/);
  assert.match(formatDueDate(day, formattingLocales.hi), /दिस/);
  assert.equal(translate('en', 'continueAsGuest'), 'Continue as guest');
  assert.match(translate('hi', 'continueAsGuest'), /अतिथि/);
});

test('Expo references correctly sized branding PNGs and all three onboarding JPEGs are bundled', () => {
  const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  const splash = config.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
  assert.ok(splash);
  assert.equal(config.android.adaptiveIcon.backgroundColor, '#49253F');
  assert.equal(splash[1].backgroundColor, config.android.adaptiveIcon.backgroundColor);
  const assets = [
    [config.icon, 1024, 2],
    [config.android.adaptiveIcon.foregroundImage, 1024, 6],
    [config.web.favicon, 64, 2],
    [splash[1].image, 512, 6],
  ] as const;
  for (const [path, side, colorType] of assets) {
    const png = readFileSync(new URL(path, new URL('../', import.meta.url)));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), side);
    assert.equal(png.readUInt32BE(20), side);
    assert.equal(png[25], colorType);
  }
  for (const photo of ['welcome', 'customers', 'orders']) {
    const jpeg = readFileSync(new URL('../assets/onboarding/' + photo + '.jpg', import.meta.url));
    assert.equal(jpeg.readUInt16BE(0), 0xffd8);
    assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9);
  }
});

test('the bundled admin artwork includes distinct sign-in and guest photos and a 2:1 dashboard image', () => {
  const assets = new URL('../assets/studio/', import.meta.url);
  const signIn = readFileSync(new URL('sign-in-atelier.jpg', assets));
  const guest = readFileSync(new URL('guest-atelier.jpg', assets));

  for (const photo of [signIn, guest]) {
    assert.equal(photo.readUInt16BE(0), 0xffd8);
    assert.equal(photo.readUInt16BE(photo.length - 2), 0xffd9);
  }
  assert.notDeepEqual(signIn, guest);

  const dashboard = readFileSync(new URL('dashboard-fabrics.png', assets));
  assert.equal(dashboard.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(dashboard.readUInt32BE(16), dashboard.readUInt32BE(20) * 2);
});
