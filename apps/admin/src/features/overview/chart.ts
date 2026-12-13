export function groupDueDates(orders: ReadonlyArray<{ fulfillmentDate: string }>) {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const date = order.fulfillmentDate;
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return Array.from(counts, ([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function barWidth(value: number, scale: number): `${number}%` {
  return `${scale > 0 ? Math.min(100, Math.max(0, value / scale * 100)) : 0}%`;
}

export function formatOverviewDate(day: string, locale: string) {
  const format = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return format.format(new Date(day + 'T00:00:00Z'));
}
