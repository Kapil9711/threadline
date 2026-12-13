import type { Overview } from '../../api/types';

export type SearchMode = 'customer' | 'order';

export type OverviewMetricTone = 'ready' | 'accent' | 'danger';

export type OverviewMetricItem = {
  key: 'openOrders' | 'upcomingOrders' | 'overdueOrders';
  value: number;
  tone: OverviewMetricTone;
  unitKey: 'ordersUnit' | 'next7DaysUnit' | 'overdueUnit';
  progress?: number;
};

/**
 * Returns the quick-search modes permitted for the current account.
 */
export function availableSearchModes(canCustomers: boolean, canOrders: boolean): SearchMode[] {
  const modes: SearchMode[] = [];
  if (canCustomers) modes.push('customer');
  if (canOrders) modes.push('order');
  return modes;
}

/**
 * Resolves the target route and trimmed query for a dashboard quick search.
 */
export function resolveSearchAction(
  mode: SearchMode,
  rawQuery: string,
  canCustomers: boolean,
  canOrders: boolean,
): { target: '/customers' | '/orders'; mode: SearchMode; query: string } | null {
  const query = rawQuery.trim();
  if (mode === 'customer' && canCustomers) {
    return { target: '/customers', mode: 'customer', query };
  }
  if (mode === 'order' && canOrders) {
    return { target: '/orders', mode: 'order', query };
  }
  if (canOrders) return { target: '/orders', mode: 'order', query };
  if (canCustomers) return { target: '/customers', mode: 'customer', query };
  return null;
}

/**
 * Maps overview API totals into the three top-row bento KPI cards.
 */
export function buildOverviewMetrics(data: Overview): OverviewMetricItem[] {
  const progress = data.openOrders > 0 ? Math.min(1, Math.max(0, data.dueThisWeek / data.openOrders)) : 0;
  return [
    { key: 'openOrders', value: data.openOrders, tone: 'ready', unitKey: 'ordersUnit' },
    { key: 'upcomingOrders', value: data.dueThisWeek, tone: 'accent', unitKey: 'next7DaysUnit', progress },
    { key: 'overdueOrders', value: data.overdueOrders, tone: 'danger', unitKey: 'overdueUnit' },
  ];
}
