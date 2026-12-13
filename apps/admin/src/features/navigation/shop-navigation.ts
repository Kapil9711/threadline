import type { Account, Feature, Role, RolePermission } from '../../api/types';
import { hasPermission } from '../access/store.ts';

const overviewTab = { route: '/dashboard', label: 'overviewTab', icon: 'overview' } as const;
const customersTab = { route: '/customers', label: 'customers', icon: 'customers' } as const;
const ordersTab = { route: '/orders', label: 'orders', icon: 'orders' } as const;
const tasksTab = { route: '/tasks', label: 'tasks', icon: 'calendar' } as const;
const adminTabs = [overviewTab, tasksTab, customersTab, ordersTab] as const;
const clientTabs = [ordersTab, tasksTab] as const;

export type ShopTab = typeof adminTabs[number];

export function shopTabs(role: Role, permissions?: RolePermission[] | null): readonly ShopTab[] {
  if (!permissions) return role === 'admin' ? adminTabs : clientTabs;
  const canRead = (key: string) => permissions.some((item) => item.featureKey === key && item.read);
  return [
    ...(canRead('overview') ? [overviewTab] : []),
    ...(canRead('orders') ? [tasksTab] : []),
    ...(canRead('customers') ? [customersTab] : []),
    ...(canRead('orders') ? [ordersTab] : []),
  ];
}

/**
 * Returns the initial authenticated route, preferring the overview screen when permitted.
 */
export function landingRoute(account: Account | null | undefined): ShopTab['route'] | '/settings' {
  if (hasPermission(account, null, 'overview', 'read')) return '/dashboard';
  const permissions = account?.rbacRoleId ? (account.permissions ?? []) : null;
  return shopTabs(account?.role ?? 'client', permissions)[0]?.route ?? '/settings';
}

export function isActiveTab(pathname: string, tab: ShopTab) {
  if (pathname === '/customers/approve') return false;
  return pathname === tab.route || pathname.startsWith(tab.route + '/');
}

/**
 * Returns whether an admin route requires an active client selection before loading shop data.
 */
export function routeRequiresClient(route: string): boolean {
  return (
    route === '/' ||
    route.startsWith('/dashboard') ||
    route.startsWith('/tasks') ||
    route.startsWith('/customers') ||
    route.startsWith('/orders')
  );
}

export function expandActiveDockTab(width: number, fontScale: number) {
  return width >= 360 && fontScale < 1.3;
}

export function isDrawerSwipeStart(startX: number, edgeWidth: number, dx: number) {
  return startX <= edgeWidth && dx > 0;
}

type Swipe = { dx: number; dy: number; vx: number };

export function isHorizontalSwipe(dx: number, dy: number) {
  return Math.abs(dx) >= 12 && Math.abs(dx) > Math.abs(dy) * 1.4;
}

export function completedSwipe({ dx, dy, vx }: Swipe) {
  const fastFlick = Math.abs(dx) >= 24 && Math.sign(dx) === Math.sign(vx) && Math.abs(vx) > 0.45;
  return isHorizontalSwipe(dx, dy) && (Math.abs(dx) >= 58 || fastFlick);
}

export function pagerDragPosition(index: number, dx: number, width: number, pageCount: number) {
  if (width <= 0) return index;
  const minimum = Math.max(0, index - 1);
  const maximum = Math.min(pageCount - 1, index + 1);
  return Math.max(minimum, Math.min(maximum, index - dx / width));
}

export function pagerSwipeIndex(index: number, pageCount: number, swipe: Swipe, width: number) {
  if (width <= 0 || !isHorizontalSwipe(swipe.dx, swipe.dy)) return index;
  const committed = Math.abs(swipe.dx) >= Math.min(width * 0.24, 110) || (
    Math.abs(swipe.dx) >= 24 && Math.abs(swipe.vx) > 0.45 && Math.sign(swipe.dx) === Math.sign(swipe.vx)
  );
  if (!committed) return index;
  return Math.max(0, Math.min(pageCount - 1, index + (swipe.dx < 0 ? 1 : -1)));
}

const coreFeatureKeys = new Set(['overview', 'customers', 'orders']);

export type CustomFeatureNavItem = {
  key: string;
  label: string;
  route: '/customers/approve' | `/features/${string}`;
  icon: 'check' | 'overview';
  isApproval: boolean;
};

/**
 * Formats a snake_case feature key into a readable title when feature metadata is unavailable.
 */
export function formatFeatureLabel(key: string): string {
  return key
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function isApprovalFeature(key: string, label: string): boolean {
  return /approv|verif/i.test(key) || /approv|verif/i.test(label);
}

/**
 * Returns sidebar/drawer links for non-core features that the current account or active client can read.
 */
export function customFeatureNavItems(
  account: Account | null | undefined,
  activePermissions: RolePermission[] | null,
  features?: readonly Feature[],
): CustomFeatureNavItem[] {
  if (!account) return [];
  const items: CustomFeatureNavItem[] = [];

  if (features) {
    for (const feature of features) {
      if (feature.builtIn || coreFeatureKeys.has(feature.key)) continue;
      if (!hasPermission(account, activePermissions, feature.key, 'read')) continue;
      const isApproval = isApprovalFeature(feature.key, feature.name);
      items.push({
        key: feature.key,
        label: feature.name,
        route: isApproval ? '/customers/approve' : `/features/${feature.key}`,
        icon: isApproval ? 'check' : 'overview',
        isApproval,
      });
    }
    return items;
  }

  const effective = activePermissions ?? (account.rbacRoleId ? (account.permissions ?? []) : []);
  for (const perm of effective) {
    if (coreFeatureKeys.has(perm.featureKey) || !perm.read) continue;
    const label = formatFeatureLabel(perm.featureKey);
    const isApproval = isApprovalFeature(perm.featureKey, label);
    items.push({
      key: perm.featureKey,
      label,
      route: isApproval ? '/customers/approve' : `/features/${perm.featureKey}`,
      icon: isApproval ? 'check' : 'overview',
      isApproval,
    });
  }
  return items;
}
