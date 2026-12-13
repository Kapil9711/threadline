import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import type { PressableStateCallbackType, TextInput } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useStore } from 'zustand';
import { orderKeys } from '../../../api/keys';
import type { Customer, PaymentStatus } from '../../../api/types';
import { useSubmission } from '../../../api/use-submit';
import { useSession } from '../../../features/auth/use-session';
import { AddCustomerSheet } from '../../../features/customers/AddCustomerSheet';
import { CustomerPickerSheet } from '../../../features/customers/CustomerPickerSheet';
import { formatDueDate } from '../../../features/guest/preview';
import { OrderImagePicker } from '../../../features/orders/OrderImagePicker';
import { PaymentFields } from '../../../features/orders/PaymentFields';
import { useCreateOrder } from '../../../features/orders/queries';
import { orderCustomerSelection, orderFilters } from '../../../features/orders/store';
import { isCalendarDate, validateOrderAmounts } from '../../../features/orders/validation';
import { formattingLocales } from '../../../features/preferences/messages';
import { usePreferences } from '../../../features/preferences/Provider';
import { ApiFeedback, hasServerFieldError } from '../../../ui/ApiState';
import { Button } from '../../../ui/Controls';
import { DatePickerSheet } from '../../../ui/DatePickerSheet';
import { Icon } from '../../../ui/Icon';
import { Field, Panel, PermissionGate, ShopScreen } from '../../../ui/Shop';
import { SuccessModal } from '../../../ui/SuccessModal';

export default function NewOrderRoute() {
  return <PermissionGate featureKey="orders" action="create"><NewOrder /></PermissionGate>;
}

function NewOrder() {
  const styles = useStyles();
  const { theme } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { revision } = useSession();
  const { t, language } = usePreferences();
  const locale = formattingLocales[language];
  const [customer, setCustomer] = useState<Customer>();
  const chosenCustomer = useStore(orderCustomerSelection, (state) => state.customer);
  useEffect(() => {
    if (!chosenCustomer) return;
    setCustomer(chosenCustomer);
    orderCustomerSelection.setState({ customer: undefined });
  }, [chosenCustomer]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [fulfillmentDate, setFulfillmentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [thumbnailImage, setThumbnailImage] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paymentMode, setPaymentMode] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const pickerTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const dateTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const totalInput = useRef<ComponentRef<typeof TextInput>>(null);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const mutation = useCreateOrder();
  const save = useSubmission(mutation.mutateAsync);
  const saved = mutation.data;
  const invalidDate = (submitted && !isCalendarDate(fulfillmentDate.trim())) || hasServerFieldError(mutation.error, 'fulfillmentDate');
  const amounts = validateOrderAmounts(totalAmount, paymentAmount, paymentStatus);
  const amountError = submitted && 'error' in amounts ? amounts.error : undefined;
  const serverTotalError = hasServerFieldError(mutation.error, 'totalAmount');
  const serverPaymentError = paymentStatus !== 'unpaid' && hasServerFieldError(mutation.error, 'paymentAmount');

  useEffect(() => {
    if (serverTotalError) totalInput.current?.focus();
    else if (serverPaymentError) amountInput.current?.focus();
  }, [serverTotalError, serverPaymentError]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/orders');
  }

  function submit() {
    setSubmitted(true);
    if (!customer) {
      setPickerOpen(true);
    } else if (!isCalendarDate(fulfillmentDate.trim())) {
      setDatePickerOpen(true);
    } else if ('error' in amounts) {
      (amounts.error.field === 'totalAmount' ? totalInput : amountInput).current?.focus();
    } else {
      void save({
        customerId: customer.id,
        fulfillmentDate: fulfillmentDate.trim(),
        notes: notes.trim(),
        thumbnailImage,
        paymentStatus,
        paymentMode: paymentMode.trim(),
        ...amounts,
      });
    }
  }

  return <ShopScreen title={t('newOrderAction')} subtitle={t('newOrderHelp')} compact hasInputs onBack={goBack} backDisabled={mutation.isPending}>
    <Panel>
      <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{t('customer')}</Text>
          <Pressable
            ref={pickerTrigger}
            accessibilityRole="button"
            disabled={mutation.isPending}
            onPress={() => setPickerOpen(true)}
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
          {submitted && !customer && <Text accessibilityRole="alert" style={styles.requiredMessage}>{t('requiredField')}</Text>}
          {hasServerFieldError(mutation.error, 'customerId') && (
            <Text accessibilityRole="alert" style={styles.requiredMessage}>{t('requestInvalid')}</Text>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{t('dueField')}</Text>
          <Pressable
            ref={dateTrigger}
            accessibilityRole="button"
            disabled={mutation.isPending}
            onPress={() => setDatePickerOpen(true)}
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
          {invalidDate && <Text accessibilityRole="alert" style={styles.requiredMessage}>{t('invalidDate')}</Text>}
        </View>

        <Field label={t('notes')} value={notes} onChangeText={(value) => { setNotes(value); mutation.reset(); }} multiline maxLength={2000}
          error={hasServerFieldError(mutation.error, 'notes') ? t('requestInvalid') : undefined} editable={!mutation.isPending} />
        <OrderImagePicker
          value={thumbnailImage}
          disabled={mutation.isPending}
          onChange={(value) => { setThumbnailImage(value); mutation.reset(); }}
        />
        <PaymentFields paymentStatus={paymentStatus} paymentMode={paymentMode}
          totalAmount={totalAmount} paymentAmount={paymentAmount}
          totalRef={totalInput} amountRef={amountInput}
          onChangeTotal={(value) => { setTotalAmount(value); mutation.reset(); }}
          onChangeAmount={(value) => { setPaymentAmount(value); mutation.reset(); }}
          totalError={amountError?.field === 'totalAmount' ? t(amountError.message) : serverTotalError ? t('requestInvalid') : undefined}
          amountError={amountError?.field === 'paymentAmount' ? t(amountError.message) : serverPaymentError ? t('requestInvalid') : undefined}
          onChangeStatus={(value) => { setPaymentStatus(value); mutation.reset(); }}
          onChangeMode={(value) => { setPaymentMode(value); mutation.reset(); }}
          disabled={mutation.isPending}
          statusError={hasServerFieldError(mutation.error, 'paymentStatus') ? t('requestInvalid') : undefined}
          modeError={hasServerFieldError(mutation.error, 'paymentMode') ? t('requestInvalid') : undefined} />
        <ApiFeedback error={serverTotalError || serverPaymentError ? undefined : mutation.error} />
        <Button icon="check" onPress={submit} disabled={mutation.isPending}>{t(mutation.isPending ? 'saving' : 'newOrder')}</Button>
      </Panel>
    <CustomerPickerSheet
      open={pickerOpen}
      selectedId={customer?.id}
      onClose={() => setPickerOpen(false)}
      onSelect={(item) => {
        setCustomer(item);
        mutation.reset();
      }}
      onCreateCustomer={() => setAddCustomerOpen(true)}
      returnFocusRef={pickerTrigger}
    />
    <AddCustomerSheet
      open={addCustomerOpen}
      onClose={() => setAddCustomerOpen(false)}
      onCreated={(created) => {
        setCustomer(created);
        setPickerOpen(false);
        mutation.reset();
      }}
    />
    <DatePickerSheet
      open={datePickerOpen}
      value={fulfillmentDate}
      title={t('fulfillmentLabel')}
      onClose={() => setDatePickerOpen(false)}
      onSelect={(iso) => {
        setFulfillmentDate(iso);
        mutation.reset();
      }}
      returnFocusRef={dateTrigger}
    />
    <SuccessModal
      open={!!saved}
      title={t('orderSaved')}
      message={saved ? `${saved.orderNumber}${customer ? ` · ${customer.name}` : ''}` : ''}
      actionLabel={t('done')}
      onConfirm={() => {
        orderFilters.getState().reset();
        void queryClient.invalidateQueries({ queryKey: orderKeys.all(revision), refetchType: 'all' });
        if (router.canDismiss()) router.dismissTo('/orders');
        else router.replace('/orders');
      }}
    />
  </ShopScreen>;
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  return useMemo(() => {
    const sheet = StyleSheet.create({
      fieldGroup: { gap: r.ms(4) },
      fieldLabel: { fontSize: r.fs(13), fontWeight: '600', color: theme.colors.text },
      selectorBase: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: r.ms(10),
        paddingHorizontal: r.ms(12),
        paddingVertical: r.ms(8),
        borderRadius: r.ms(14),
        backgroundColor: theme.colors.background,
        borderWidth: 1,
      },
      selectorLeft: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(10),
      },
      selectorIcon: {
        width: r.ms(34),
        height: r.ms(34),
        borderRadius: r.ms(10),
        backgroundColor: theme.isDark ? theme.colors.surface : theme.colors.blush,
        alignItems: 'center',
        justifyContent: 'center',
      },
      selectorCopy: { flex: 1, minWidth: 0, gap: r.ms(1) },
      selectorValue: { fontSize: r.fs(14), fontWeight: '600', color: theme.colors.text },
      selectorPlaceholder: { fontSize: r.fs(14), color: theme.colors.textMuted },
      selectorMeta: { fontSize: r.fs(12), color: theme.colors.textMuted },
      pressed: { opacity: 0.85 },
    });
    return {
      fieldGroup: sheet.fieldGroup,
      fieldLabel: sheet.fieldLabel,
      selector: (invalid: boolean) => ({ pressed }: PressableStateCallbackType) => [
        sheet.selectorBase,
        { borderColor: invalid ? theme.colors.danger : theme.colors.border },
        pressed && sheet.pressed,
      ],
      selectorLeft: sheet.selectorLeft,
      selectorIcon: sheet.selectorIcon,
      selectorCopy: sheet.selectorCopy,
      selectorValue: sheet.selectorValue,
      selectorPlaceholder: sheet.selectorPlaceholder,
      selectorMeta: sheet.selectorMeta,
      requiredMessage: theme.styles.text.danger,
    };
  }, [theme, r]);
}
