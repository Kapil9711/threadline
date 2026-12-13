export type OrderNotificationPayload = {
  orderId: string;
  orderNumber: string;
  status: string;
  statusLabel: string;
  fulfillmentDate?: string;
  paymentStatus?: string;
  title: string;
  body: string;
  imageUrl?: string;
};

export type RichOrderNotificationContent = {
  title: string;
  body: string;
  subtitle: string;
  detailText: string;
  imageUrl?: string;
  orderId: string;
  orderNumber: string;
};

function readString(data: Record<string, unknown>, key: string): string | undefined {
  const value = data[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Parses FCM/Notifee data into a typed order notification payload.
 */
export function parseOrderNotificationData(data?: Record<string, unknown>): OrderNotificationPayload | null {
  if (!data) return null;
  const orderId = readString(data, 'orderId');
  const orderNumber = readString(data, 'orderNumber');
  if (!orderId || !orderNumber) return null;

  const status = readString(data, 'status') ?? 'in_progress';
  const statusLabel = readString(data, 'statusLabel') ?? status;
  return {
    orderId,
    orderNumber,
    status,
    statusLabel,
    fulfillmentDate: readString(data, 'fulfillmentDate'),
    paymentStatus: readString(data, 'paymentStatus'),
    title: readString(data, 'title') ?? 'Sunrise Tailors',
    body: readString(data, 'body') ?? `Order ${orderNumber} · ${statusLabel}`,
    imageUrl: readString(data, 'imageUrl'),
  };
}

/**
 * Builds cross-platform title, subtitle, expanded text, and optional image URL for Notifee.
 */
export function buildRichNotificationContent(payload: OrderNotificationPayload): RichOrderNotificationContent {
  const parts = [payload.orderNumber, payload.statusLabel];
  if (payload.fulfillmentDate) {
    parts.push(`Due ${payload.fulfillmentDate}`);
  }
  const subtitle = parts.join(' · ');

  const lines = [payload.body, `Order: ${payload.orderNumber}`, `Status: ${payload.statusLabel}`];
  if (payload.fulfillmentDate) lines.push(`Due date: ${payload.fulfillmentDate}`);
  if (payload.paymentStatus) lines.push(`Payment: ${payload.paymentStatus}`);

  return {
    title: payload.title,
    body: payload.body,
    subtitle,
    detailText: lines.join('\n'),
    imageUrl: payload.imageUrl,
    orderId: payload.orderId,
    orderNumber: payload.orderNumber,
  };
}
