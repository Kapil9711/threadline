import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStatusChange } from '../src/features/orders/status-change.ts';
import { shouldDismissSheet } from '../src/ui/bottom-sheet-gesture.ts';

test('the bottom sheet dismisses on a deliberate downward drag or flick', () => {
  assert.equal(shouldDismissSheet(80, 0.1, 340), true);
  assert.equal(shouldDismissSheet(42, 0.7, 340), true);
  assert.equal(shouldDismissSheet(42, 0.2, 340), false);
  assert.equal(shouldDismissSheet(12, 0.9, 340), false);
  assert.equal(shouldDismissSheet(-100, -0.9, 340), false);
});

test('the dismissal distance adapts to the sheet height within sensible limits', () => {
  assert.equal(shouldDismissSheet(64, 0, 100), true);
  assert.equal(shouldDismissSheet(64, 0, 800), false);
  assert.equal(shouldDismissSheet(120, 0, 800), true);
});

test('the status sheet only offers the next legal transition and stops at collected', () => {
  assert.deepEqual(nextStatusChange('received'), { from: 'received', to: 'in_progress' });
  assert.deepEqual(nextStatusChange('in_progress'), { from: 'in_progress', to: 'ready' });
  assert.deepEqual(nextStatusChange('ready'), { from: 'ready', to: 'collected' });
  assert.equal(nextStatusChange('collected'), undefined);
});
