export type OrderNotificationPayload = {
  orderId: string;
  orderNumber: string;
  status: string;
  statusLabel: string;
  fulfillmentDate?: string;
  paymentStatus?: string;
  totalAmount?: string;
  paymentAmount?: string;
  title: string;
  body: string;
  imageUrl?: string;
};

/** Android can expand either a large picture or text; use text when there is no image. */
export function buildAndroidOrderStyle(content: RichOrderNotificationContent, types: { picture: 0; text: 1 }) {
  if (content.imageUrl) {
    return {
      type: types.picture,
      picture: content.imageUrl,
      title: content.title,
      summary: content.body,
    };
  }
  return { type: types.text, text: content.detailText, title: content.title, summary: content.subtitle };
}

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
    totalAmount: readString(data, 'totalAmount'),
    paymentAmount: readString(data, 'paymentAmount'),
    title: readString(data, 'title') ?? 'Sunrise Tailors',
    body: readString(data, 'body') ?? `Order ${orderNumber} · ${statusLabel}`,
    imageUrl: readString(data, 'imageUrl'),
  };
}

/**
 * Builds cross-platform title, subtitle, expanded text, and optional image URL for Notifee.
 */
export function buildRichNotificationContent(payload: OrderNotificationPayload): RichOrderNotificationContent {
  const readPaise = (value?: string) => {
    if (!value || !/^\d+$/.test(value)) return undefined;
    const paise = Number(value);
    if (!Number.isSafeInteger(paise)) return undefined;
    return paise;
  };
  const total = readPaise(payload.totalAmount);
  const paid = readPaise(payload.paymentAmount);
  const due = total !== undefined && paid !== undefined ? Math.max(0, total - paid) : undefined;
  const amount = due === undefined ? undefined : `₹${(due / 100).toLocaleString('en-IN', { minimumFractionDigits: due % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const message = [payload.statusLabel, ...(amount ? [`Amount due: ${amount}`] : [])].join(' · ');

  return {
    title: payload.title,
    body: message,
    subtitle: '',
    detailText: message,
    imageUrl: payload.imageUrl,
    orderId: payload.orderId,
    orderNumber: payload.orderNumber,
  };
}
