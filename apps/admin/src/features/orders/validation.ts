import type { PaymentStatus } from '../../api/types';

type AmountError = {
  field: 'totalAmount' | 'paymentAmount';
  message: 'invalidOrderTotal' | 'invalidPartialAmount' | 'invalidPaidAmount';
};

function parseAmount(value: string) {
  const normalized = value.trim().replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - '०'.charCodeAt(0)));
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(normalized)) return undefined;
  const [rupees, paise = ''] = normalized.split('.');
  return Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
}

export function validateOrderAmounts(total: string, received: string, status: PaymentStatus):
  { error: AmountError } | { totalAmount: number; paymentAmount: number } {
  const totalAmount = parseAmount(total);
  if (!totalAmount) return { error: { field: 'totalAmount', message: 'invalidOrderTotal' } };
  if (status === 'unpaid') return { totalAmount, paymentAmount: 0 };
  const paymentAmount = parseAmount(received);
  if (status === 'paid') {
    return paymentAmount === totalAmount
      ? { totalAmount, paymentAmount }
      : { error: { field: 'paymentAmount', message: 'invalidPaidAmount' } };
  }
  if (!paymentAmount || paymentAmount >= totalAmount) {
    return { error: { field: 'paymentAmount', message: 'invalidPartialAmount' } };
  }
  return { totalAmount, paymentAmount };
}

export function amountInputValue(amount: number | null | undefined) {
  return amount == null ? '' : String(amount / 100);
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
