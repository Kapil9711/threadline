export const tableDateOptions = { day: 'numeric', month: 'short', year: 'numeric' } as const;

export function formatTableDate(timestamp: string | undefined, formatter: Intl.DateTimeFormat) {
  const time = timestamp ? Date.parse(timestamp) : NaN;
  return Number.isFinite(time) ? formatter.format(time) : undefined;
}
