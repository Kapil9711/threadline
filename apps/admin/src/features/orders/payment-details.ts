import type { Order, PaymentStatus } from '../../api/types';

export const paymentStatusLabel = {
  unpaid: 'paymentUnpaid',
  partial: 'paymentPartial',
  paid: 'paymentPaid',
} as const satisfies Record<PaymentStatus, string>;

export function orderPaymentDetails(
  order: Pick<Order, 'totalAmount' | 'paymentAmount' | 'paymentStatus' | 'paymentMode'>,
  currency: Intl.NumberFormat,
  t: (key: 'amountNotSet' | 'paymentModeNotSet' | typeof paymentStatusLabel[PaymentStatus]) => string,
) {
  return [
    { label: 'orderTotal', value: order.totalAmount == null ? t('amountNotSet') : currency.format(order.totalAmount / 100) },
    { label: 'paymentAmount', value: order.paymentAmount == null ? t('amountNotSet') : currency.format(order.paymentAmount / 100) },
    { label: 'paymentStatus', value: t(paymentStatusLabel[order.paymentStatus]) },
    { label: 'paymentModeLabel', value: order.paymentMode || t('paymentModeNotSet') },
  ] as const;
}
