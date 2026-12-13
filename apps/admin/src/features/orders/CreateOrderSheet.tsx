import { useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, type TextInput, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { orderKeys } from '../../api/keys';
import type { AdminOrder, Customer, PaymentStatus } from '../../api/types';
import { useSubmission } from '../../api/use-submit';
import { ApiFeedback, hasServerFieldError } from '../../ui/ApiState';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Controls';
import { DatePickerSheet } from '../../ui/DatePickerSheet';
import { Icon } from '../../ui/Icon';
import { LoadingModal } from '../../ui/LoadingModal';
import { Field } from '../../ui/Shop';
import { SuccessModal } from '../../ui/SuccessModal';
import { useSession } from '../auth/use-session';
import { AddCustomerSheet } from '../customers/AddCustomerSheet';
import { CustomerPickerSheet } from '../customers/CustomerPickerSheet';
import { formatDueDate } from '../guest/preview';
import { formattingLocales } from '../preferences/messages';
import { usePreferences } from '../preferences/Provider';
import { OrderImagePicker } from './OrderImagePicker';
import { PaymentFields } from './PaymentFields';
import { useCreateOrder } from './queries';
import { orderFilters } from './store';
import { isCalendarDate, validateOrderAmounts } from './validation';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (order: AdminOrder) => void;
};

type SubSheet = 'none' | 'customer' | 'addCustomer' | 'date';

/**
 * Bottom sheet / centered modal for creating a new order with a fixed bottom Create Order button,
 * inline customer picker, date picker, garment photo compression, and payment fields.
 */
export function CreateOrderSheet({ open, onClose, onCreated }: Props) {
  const styles = useStyles();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const { revision } = useSession();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];

  const [customer, setCustomer] = useState<Customer>();
  const [fulfillmentDate, setFulfillmentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [thumbnailImage, setThumbnailImage] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paymentMode, setPaymentMode] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [subSheet, setSubSheet] = useState<SubSheet>('none');
  const [createdOrder, setCreatedOrder] = useState<{ order: AdminOrder; customerName?: string } | null>(null);

  const pickerTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const dateTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const totalInput = useRef<ComponentRef<typeof TextInput>>(null);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);

  const mutation = useCreateOrder();
  const save = useSubmission(mutation.mutateAsync);

  const invalidDate = (submitted && !isCalendarDate(fulfillmentDate.trim())) || hasServerFieldError(mutation.error, 'fulfillmentDate');
  const amounts = validateOrderAmounts(totalAmount, paymentAmount, paymentStatus);
  const amountError = submitted && 'error' in amounts ? amounts.error : undefined;
  const serverTotalError = hasServerFieldError(mutation.error, 'totalAmount');
  const serverPaymentError = paymentStatus !== 'unpaid' && hasServerFieldError(mutation.error, 'paymentAmount');

  useEffect(() => {
    if (!open) {
      setSubSheet('none');
      return;
    }
    mutation.reset();
    setCustomer(undefined);
    setFulfillmentDate('');
    setNotes('');
    setThumbnailImage('');
    setPaymentStatus('unpaid');
    setPaymentMode('');
    setTotalAmount('');
    setPaymentAmount('');
    setSubmitted(false);
    setSubSheet('none');
  }, [open, mutation.reset]);

  useEffect(() => {
    if (serverTotalError) totalInput.current?.focus();
    else if (serverPaymentError) amountInput.current?.focus();
  }, [serverTotalError, serverPaymentError]);

  async function submit() {
    if (mutation.isPending) return;
    setSubmitted(true);
    if (!customer) {
      setSubSheet('customer');
      return;
    }
    if (!isCalendarDate(fulfillmentDate.trim())) {
      setSubSheet('date');
      return;
    }
    if ('error' in amounts) {
      (amounts.error.field === 'totalAmount' ? totalInput : amountInput).current?.focus();
      return;
    }
    try {
      const created = await save({
        customerId: customer.id,
        fulfillmentDate: fulfillmentDate.trim(),
        notes: notes.trim(),
        thumbnailImage,
        paymentStatus,
        paymentMode: paymentMode.trim(),
        ...amounts,
      });
      if (created) {
        orderFilters.getState().reset();
        void queryClient.invalidateQueries({ queryKey: orderKeys.all(revision), refetchType: 'all' });
        setCreatedOrder({ order: created, customerName: customer.name });
        mutation.reset();
        onClose();
      }
    } catch {
      // Displayed via ApiFeedback
    }
  }

  return (
    <>
      <BottomSheet
        open={open && subSheet === 'none'}
        title={t('newOrderAction')}
        onClose={() => { if (!mutation.isPending) onClose(); }}
        dismissDisabled={mutation.isPending}
        keyboardAvoiding
        footer={
          <Button icon="check" onPress={() => void submit()} disabled={mutation.isPending}>
            {t(mutation.isPending ? 'saving' : 'newOrderAction')}
          </Button>
        }
      >
        <View style={styles.form}>
          <View style={styles.heroCard}>
            <View aria-hidden style={styles.heroIconBadge}>
              <Icon name="orders" tint={theme.colors.primary} size={18} />
            </View>
            <View style={styles.heroCopy}>
              <Text numberOfLines={1} style={styles.heroTitle}>
                {customer ? customer.name : t('newOrderAction')}
              </Text>
              <Text numberOfLines={1} style={styles.heroSubtitle}>
                {fulfillmentDate ? formatDueDate(fulfillmentDate, locale) : t('createOrderSubtitle')}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t('customer')}</Text>
              <Pressable
                ref={pickerTrigger}
                accessibilityRole="button"
                disabled={mutation.isPending}
                onPress={() => setSubSheet('customer')}
                style={styles.selector(submitted && !customer)}
              >
                <View style={styles.selectorLeft}>
                  <View style={styles.selectorIcon}>
                    <Icon name="customers" tint={theme.colors.primary} size={17} />
                  </View>
                  <View style={styles.selectorCopy}>
                    <Text numberOfLines={1} style={customer ? styles.selectorValue : styles.selectorPlaceholder}>
                      {customer ? customer.name : t('chooseCustomer')}
                    </Text>
                    {customer && <Text numberOfLines={1} style={styles.selectorMeta}>{customer.phone}</Text>}
                  </View>
                </View>
                <Icon name="chevronDown" tint={theme.colors.textMuted} size={16} />
              </Pressable>
              {submitted && !customer && (
                <Text accessibilityRole="alert" style={styles.errorText}>{t('requiredField')}</Text>
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t('dueField')}</Text>
              <Pressable
                ref={dateTrigger}
                accessibilityRole="button"
                disabled={mutation.isPending}
                onPress={() => setSubSheet('date')}
                style={styles.selector(invalidDate)}
              >
                <View style={styles.selectorLeft}>
                  <View style={styles.selectorIcon}>
                    <Icon name="calendar" tint={theme.colors.primary} size={17} />
                  </View>
                  <Text numberOfLines={1} style={fulfillmentDate ? styles.selectorValue : styles.selectorPlaceholder}>
                    {fulfillmentDate ? formatDueDate(fulfillmentDate, locale) : t('dueField')}
                  </Text>
                </View>
                <Icon name="chevronDown" tint={theme.colors.textMuted} size={16} />
              </Pressable>
              {invalidDate && (
                <Text accessibilityRole="alert" style={styles.errorText}>{t('invalidDate')}</Text>
              )}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Field
              label={t('notes')}
              value={notes}
              onChangeText={(value) => { setNotes(value); mutation.reset(); }}
              multiline
              maxLength={2000}
              error={hasServerFieldError(mutation.error, 'notes') ? t('requestInvalid') : undefined}
              editable={!mutation.isPending}
            />

            <OrderImagePicker
              value={thumbnailImage}
              disabled={mutation.isPending}
              onChange={(value) => { setThumbnailImage(value); mutation.reset(); }}
            />
          </View>

          <View style={styles.sectionCard}>
            <PaymentFields
              paymentStatus={paymentStatus}
              paymentMode={paymentMode}
              totalAmount={totalAmount}
              paymentAmount={paymentAmount}
              totalRef={totalInput}
              amountRef={amountInput}
              onChangeTotal={(value) => { setTotalAmount(value); mutation.reset(); }}
              onChangeAmount={(value) => { setPaymentAmount(value); mutation.reset(); }}
              totalError={amountError?.field === 'totalAmount' ? t(amountError.message) : serverTotalError ? t('requestInvalid') : undefined}
              amountError={amountError?.field === 'paymentAmount' ? t(amountError.message) : serverPaymentError ? t('requestInvalid') : undefined}
              onChangeStatus={(value) => { setPaymentStatus(value); mutation.reset(); }}
              onChangeMode={(value) => { setPaymentMode(value); mutation.reset(); }}
              disabled={mutation.isPending}
              statusError={hasServerFieldError(mutation.error, 'paymentStatus') ? t('requestInvalid') : undefined}
              modeError={hasServerFieldError(mutation.error, 'paymentMode') ? t('requestInvalid') : undefined}
            />
          </View>

          <ApiFeedback error={serverTotalError || serverPaymentError ? undefined : mutation.error} />
        </View>
      </BottomSheet>

      <CustomerPickerSheet
        open={open && subSheet === 'customer'}
        selectedId={customer?.id}
        onSelect={(item) => {
          setCustomer(item);
          setSubSheet('none');
          mutation.reset();
        }}
        onCreateCustomer={() => setSubSheet('addCustomer')}
        onClose={() => setSubSheet('none')}
        returnFocusRef={pickerTrigger}
      />

      <AddCustomerSheet
        open={open && subSheet === 'addCustomer'}
        onCreated={(created) => {
          setCustomer(created);
          mutation.reset();
          setSubSheet('none');
        }}
        onClose={() => setSubSheet((current) => (current === 'addCustomer' ? 'customer' : 'none'))}
      />

      <DatePickerSheet
        open={open && subSheet === 'date'}
        value={fulfillmentDate}
        title={t('fulfillmentLabel')}
        onSelect={(iso) => {
          setFulfillmentDate(iso);
          mutation.reset();
        }}
        onClose={() => setSubSheet('none')}
        returnFocusRef={dateTrigger}
      />

      <LoadingModal open={mutation.isPending} title={t('creatingOrderTitle')} message={t('pleaseWait')} />

      <SuccessModal
        open={!!createdOrder}
        title={t('orderSaved')}
        message={
          createdOrder
            ? `${createdOrder.order.orderNumber}${createdOrder.customerName ? ` · ${createdOrder.customerName}` : ''}`
            : ''
        }
        actionLabel={t('done')}
        onConfirm={() => {
          const created = createdOrder;
          setCreatedOrder(null);
          mutation.reset();
          if (created) onCreated?.(created.order);
        }}
      />
    </>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      form: { gap: r.ms(12) },
      heroCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
        padding: r.ms(12),
        borderRadius: r.ms(16),
        backgroundColor: theme.isDark ? theme.colors.background : '#F8F2E7',
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      heroIconBadge: {
        width: r.ms(38),
        height: r.ms(38),
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
      },
      heroCopy: { flex: 1, minWidth: 0, gap: r.ms(2) },
      heroTitle: { fontSize: r.fs(15), fontWeight: '700', color: theme.colors.text },
      heroSubtitle: { fontSize: r.fs(11.5), color: theme.colors.textMuted },
      sectionCard: {
        gap: r.ms(12),
        padding: r.ms(14),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      fieldGroup: { gap: r.ms(4) },
      fieldLabel: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      selectorBase: {
        minHeight: 48,
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
      },
      selectorLeft: { flexDirection: 'row', alignItems: 'center', gap: r.ms(10), flex: 1, minWidth: 0 },
      selectorIcon: {
        width: r.ms(30),
        height: r.ms(30),
        borderRadius: 999,
        backgroundColor: theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      selectorCopy: { flex: 1, minWidth: 0 },
      selectorValue: { color: theme.colors.text, fontSize: r.fs(14), fontWeight: '600' },
      selectorPlaceholder: { color: theme.colors.textMuted, fontSize: r.fs(14) },
      selectorMeta: { color: theme.colors.textMuted, fontSize: r.fs(12) },
      pressed: { opacity: 0.8 },
    });

    return {
      form: sheet.form,
      heroCard: sheet.heroCard,
      heroIconBadge: sheet.heroIconBadge,
      heroCopy: sheet.heroCopy,
      heroTitle: sheet.heroTitle,
      heroSubtitle: sheet.heroSubtitle,
      sectionCard: sheet.sectionCard,
      fieldGroup: sheet.fieldGroup,
      fieldLabel: sheet.fieldLabel,
      selectorLeft: sheet.selectorLeft,
      selectorIcon: sheet.selectorIcon,
      selectorCopy: sheet.selectorCopy,
      selectorValue: sheet.selectorValue,
      selectorPlaceholder: sheet.selectorPlaceholder,
      selectorMeta: sheet.selectorMeta,
      errorText: theme.styles.text.danger,
      selector: (invalid: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: invalid ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
    };
  }, [theme, r]);
}
