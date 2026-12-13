import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';
import { useTheme } from 'react-native-fluid-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OrderStatus } from '../../../api/types';
import { useCustomerAuth } from '../../../features/auth/store';
import { formatPaise, formatShortDate, paymentLabel, statusMeta } from '../../../features/orders/OrderCard';
import { useCustomerOrder } from '../../../features/orders/queries';
import { Button } from '../../../ui/Controls';
import { Icon } from '../../../ui/Icon';
import { Screen } from '../../../ui/Screen';
import { OrderListSkeleton } from '../../../ui/Skeleton';

const progressSteps: readonly OrderStatus[] = ['received', 'in_progress', 'ready', 'collected'];

/**
 * Detailed order view showing live tailoring progress, order summary, payment breakdown, and notes.
 */
export default function CustomerOrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const styles = useStyles();
  const { theme } = useTheme();
  const shopName = useCustomerAuth((s) => s.session?.shopName) || 'Sunrise Tailors';
  const query = useCustomerOrder(id ?? '');
  const order = query.data;

  const header = (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={() => router.back()}
        style={styles.backButton}
      >
        <Icon name="back" size={20} tint="#FFFCFA" />
      </Pressable>
      <View style={styles.headerText}>
        <Text style={styles.headerTitle}>
          {order ? `${typeof order.srno === 'number' ? `#${order.srno} · ` : ''}${order.orderNumber}` : 'Order Details'}
        </Text>
        <Text style={styles.headerSubtitle}>{shopName}</Text>
      </View>
    </View>
  );

  const currentStepIndex = order ? progressSteps.indexOf(order.status) : -1;
  const totalFormatted = formatPaise(order?.totalAmount);
  const paidFormatted = formatPaise(order?.paymentAmount);
  const balanceDue =
    order && typeof order.totalAmount === 'number'
      ? formatPaise(Math.max(0, order.totalAmount - (order.paymentAmount ?? 0)))
      : null;

  return (
    <Screen
      header={header}
      safeEdges={['bottom', 'left', 'right']}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <View style={styles.content}>
        {query.isLoading ? (
          <OrderListSkeleton count={2} />
        ) : query.isError || !order ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Order unavailable</Text>
            <Text style={styles.muted}>
              {query.error instanceof Error ? query.error.message : 'Unable to load this order.'}
            </Text>
            <Button icon="refresh" onPress={() => void query.refetch()}>
              Retry
            </Button>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Order Progress</Text>
                <Text style={styles.statusTag}>
                  {statusMeta[order.status].label}{order.overdue ? ' · Overdue' : ''}
                </Text>
              </View>

              {order.status === 'cancelled' ? (
                <View style={styles.cancelledBanner}>
                  <Icon name="close" size={18} tint={theme.colors.danger} />
                  <Text style={styles.cancelledText}>This order has been cancelled.</Text>
                </View>
              ) : (
                <View style={styles.steps}>
                  {progressSteps.map((step, index) => {
                    const done = currentStepIndex >= index;
                    const meta = statusMeta[step];
                    return (
                      <View key={step} style={styles.stepRow}>
                        <View style={styles.stepDot(done)}>
                          <Icon
                            name={meta.icon}
                            size={15}
                            tint={done ? '#FFFCFA' : theme.colors.textMuted}
                          />
                        </View>
                        <Text style={styles.stepLabel(done)}>{meta.label}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {!!order.thumbnailImage && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Order Photo</Text>
                <Image source={{ uri: order.thumbnailImage }} style={styles.orderThumb} resizeMode="cover" />
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Order Summary</Text>
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Order Number</Text>
                <Text style={styles.detailValue}>{order.orderNumber}</Text>
              </View>
              {typeof order.srno === 'number' && (
                <View style={styles.detailRow}>
                  <Text style={styles.muted}>Serial No.</Text>
                  <Text style={styles.detailValue}>#{order.srno}</Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Promised Delivery</Text>
                <Text style={order.overdue ? styles.overdueValue : styles.detailValue}>
                  {formatShortDate(order.fulfillmentDate)}{order.overdue ? ' (Overdue)' : ''}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Order Placed</Text>
                <Text style={styles.detailValue}>{formatShortDate(order.createdAt)}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Last Updated</Text>
                <Text style={styles.detailValue}>{formatShortDate(order.updatedAt)}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Payment & Billing</Text>
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Total Amount</Text>
                <Text style={styles.detailValue}>{totalFormatted ?? 'Not set yet'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Amount Paid</Text>
                <Text style={styles.detailValue}>{paidFormatted ?? '₹0'}</Text>
              </View>
              {balanceDue && (
                <View style={styles.detailRow}>
                  <Text style={styles.muted}>Balance Due</Text>
                  <Text style={order.paymentStatus === 'paid' ? styles.detailValue : styles.overdueValue}>
                    {balanceDue}
                  </Text>
                </View>
              )}
              <View style={styles.detailRow}>
                <Text style={styles.muted}>Payment Status</Text>
                <Text style={styles.detailValue}>{paymentLabel[order.paymentStatus]}</Text>
              </View>
              {!!order.paymentMode && (
                <View style={styles.detailRow}>
                  <Text style={styles.muted}>Payment Mode</Text>
                  <Text style={styles.detailValue}>{order.paymentMode}</Text>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Garment & Tailoring Notes</Text>
              <Text style={order.notes ? styles.notesValue : styles.muted}>
                {order.notes || 'No tailoring notes added for this order.'}
              </Text>
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function useStyles() {
  const { theme } = useTheme();
  const r = theme.responsive;
  const insets = useSafeAreaInsets();
  return useMemo(() => {
    const sheet = StyleSheet.create({
      header: {
        backgroundColor: theme.colors.brandBackdrop,
        paddingTop: insets.top + r.ms(10),
        paddingBottom: r.ms(16),
        paddingHorizontal: r.ms(r.isCompact ? 14 : 22),
        borderBottomLeftRadius: r.ms(22),
        borderBottomRightRadius: r.ms(22),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(12),
      },
      backBase: {
        width: r.ms(40),
        height: r.ms(40),
        borderRadius: r.ms(12),
        backgroundColor: 'rgba(255, 252, 250, 0.14)',
        alignItems: 'center',
        justifyContent: 'center',
      },
      pressed: { opacity: 0.8 },
      headerText: { flex: 1 },
      headerTitle: { fontSize: r.fs(19), fontWeight: '700', color: '#FFFCFA' },
      headerSubtitle: { fontSize: r.fs(12.5), color: theme.colors.accent },
      content: {
        maxWidth: 680,
        width: '100%',
        alignSelf: 'center',
        gap: r.ms(14),
      },
      card: {
        backgroundColor: theme.colors.surface,
        borderRadius: r.ms(20),
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: r.ms(18),
        gap: r.ms(12),
      },
      cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      cardTitle: {
        fontSize: r.fs(16),
        fontWeight: '700',
        color: theme.colors.text,
      },
      statusTag: {
        fontSize: r.fs(12.5),
        fontWeight: '700',
        color: theme.colors.primary,
      },
      cancelledBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.ms(8),
        padding: r.ms(12),
        borderRadius: r.ms(12),
        backgroundColor: theme.colors.dangerSurface,
      },
      cancelledText: {
        fontSize: r.fs(13.5),
        fontWeight: '600',
        color: theme.colors.danger,
      },
      steps: { gap: r.ms(12) },
      stepRow: { flexDirection: 'row', alignItems: 'center', gap: r.ms(12) },
      stepDotBase: {
        width: r.ms(32),
        height: r.ms(32),
        borderRadius: r.ms(999),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.border,
      },
      stepDotDone: {
        backgroundColor: theme.colors.primary,
      },
      stepLabelBase: {
        fontSize: r.fs(14),
        fontWeight: '600',
        color: theme.colors.textMuted,
      },
      stepLabelDone: {
        color: theme.colors.text,
        fontWeight: '700',
      },
      detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: r.ms(4),
      },
      muted: { fontSize: r.fs(13), color: theme.colors.textMuted },
      detailValue: {
        fontSize: r.fs(13.5),
        fontWeight: '700',
        color: theme.colors.text,
        fontVariant: ['tabular-nums'],
      },
      overdueValue: {
        fontSize: r.fs(13.5),
        fontWeight: '700',
        color: theme.colors.danger,
        fontVariant: ['tabular-nums'],
      },
      notesValue: { fontSize: r.fs(14), lineHeight: r.ms(21), color: theme.colors.text },
      orderThumb: {
        width: r.ms(140),
        height: r.ms(140),
        borderRadius: r.ms(16),
        backgroundColor: theme.colors.blush,
      },
    });

    return {
      header: sheet.header,
      backButton: ({ pressed }: PressableStateCallbackType) => [sheet.backBase, pressed && sheet.pressed],
      headerText: sheet.headerText,
      headerTitle: sheet.headerTitle,
      headerSubtitle: sheet.headerSubtitle,
      content: sheet.content,
      card: sheet.card,
      cardHeader: sheet.cardHeader,
      cardTitle: sheet.cardTitle,
      statusTag: sheet.statusTag,
      cancelledBanner: sheet.cancelledBanner,
      cancelledText: sheet.cancelledText,
      steps: sheet.steps,
      stepRow: sheet.stepRow,
      stepDot: (done: boolean) => [sheet.stepDotBase, done && sheet.stepDotDone],
      stepLabel: (done: boolean) => [sheet.stepLabelBase, done && sheet.stepLabelDone],
      detailRow: sheet.detailRow,
      muted: sheet.muted,
      detailValue: sheet.detailValue,
      overdueValue: sheet.overdueValue,
      notesValue: sheet.notesValue,
      orderThumb: sheet.orderThumb,
    };
  }, [theme, r, insets.top]);
}
