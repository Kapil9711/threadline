import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderPaymentDetails } from '../src/features/orders/payment-details.ts';
import { amountInputValue, validateOrderAmounts } from '../src/features/orders/validation.ts';
import { formattingLocales, translate } from '../src/features/preferences/messages.ts';

test('order and payment amounts are converted to whole paise independently', () => {
  assert.deepEqual(validateOrderAmounts(' 1500.50 ', '३५०.०५', 'partial'), {
    totalAmount: 150050, paymentAmount: 35005,
  });
  assert.deepEqual(validateOrderAmounts('1500.50', '1500.5', 'paid'), {
    totalAmount: 150050, paymentAmount: 150050,
  });
  assert.deepEqual(validateOrderAmounts('1500.50', '', 'unpaid'), {
    totalAmount: 150050, paymentAmount: 0,
  });
});

test('amount validation identifies the first invalid field for every payment status', () => {
  for (const input of ['', '0.00', '-20', '200.005', '1e3', '10000000000']) {
    assert.deepEqual(validateOrderAmounts(input, '', 'partial'), {
      error: { field: 'totalAmount', message: 'invalidOrderTotal' },
    });
  }
  for (const input of ['', '0', '1500.50', '1500.51']) {
    assert.deepEqual(validateOrderAmounts('1500.50', input, 'partial'), {
      error: { field: 'paymentAmount', message: 'invalidPartialAmount' },
    });
  }
  assert.deepEqual(validateOrderAmounts('1500.50', '1400', 'paid'), {
    error: { field: 'paymentAmount', message: 'invalidPaidAmount' },
  });
});

test('the payment editor distinguishes an unknown amount from zero', () => {
  assert.equal(amountInputValue(null), '');
  assert.equal(amountInputValue(30505), '305.05');
  assert.equal(amountInputValue(0), '0');
});

test('order cards report the total, amount received, status, and mode as separate localized values', () => {
  const currency = new Intl.NumberFormat(formattingLocales.en, { style: 'currency', currency: 'INR' });
  assert.deepEqual(orderPaymentDetails({
    totalAmount: 125050, paymentAmount: 35005, paymentStatus: 'partial', paymentMode: 'UPI',
  }, currency, key => translate('en', key)), [
    { label: 'orderTotal', value: '₹1,250.50' },
    { label: 'paymentAmount', value: '₹350.05' },
    { label: 'paymentStatus', value: 'Partial' },
    { label: 'paymentModeLabel', value: 'UPI' },
  ]);
  assert.deepEqual(orderPaymentDetails({
    totalAmount: null, paymentAmount: 0, paymentStatus: 'unpaid', paymentMode: '',
  }, currency, key => translate('hi', key)), [
    { label: 'orderTotal', value: 'दर्ज नहीं' },
    { label: 'paymentAmount', value: '₹0.00' },
    { label: 'paymentStatus', value: 'बाकी' },
    { label: 'paymentModeLabel', value: 'दर्ज नहीं' },
  ]);
});
