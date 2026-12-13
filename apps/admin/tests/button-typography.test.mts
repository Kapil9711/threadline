import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buttonLabelTypography } from '../src/ui/button-typography.ts';

test('button labels use an explicit line height without Android font padding', () => {
  assert.deepEqual(buttonLabelTypography(13), { fontSize: 13, lineHeight: 18, includeFontPadding: false });
  const scaled = buttonLabelTypography(18);
  assert.equal(scaled.lineHeight, 25);
  assert.equal(scaled.includeFontPadding, false);
});
