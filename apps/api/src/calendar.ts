const day = 86400000;

export function shopDay(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, calendar: 'iso8601', numberingSystem: 'latn',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant);
  const lookup = (name: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === name)?.value;
  return [lookup('year'), lookup('month'), lookup('day')].join('-');
}

export function weekBounds(today: string) {
  const date = new Date(today + 'T00:00:00Z');
  const monday = date.getTime() - ((date.getUTCDay() + 6) % 7) * day;
  return {
    weekStart: new Date(monday).toISOString().slice(0, 10),
    weekEnd: new Date(monday + 6 * day).toISOString().slice(0, 10),
  };
}

export function upcomingEnd(today: string, days = 7) {
  const date = new Date(today + 'T00:00:00Z');
  return new Date(date.getTime() + days * day).toISOString().slice(0, 10);
}
