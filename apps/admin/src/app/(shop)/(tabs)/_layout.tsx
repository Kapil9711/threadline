import { type TabsDescriptor, useTabTrigger, useTabsWithTriggers } from 'expo-router/ui';
import { useStore } from 'zustand';
import { useSession } from '../../../features/auth/use-session';
import type { Role, RolePermission } from '../../../api/types';
import { activeClientStore } from '../../../features/access/store';
import { shopTabs } from '../../../features/navigation/shop-navigation';
import { ShopNavigation } from '../../../ui/ShopNavigation';
import { ShopPagerPageContext } from '../../../ui/ShopPagerPage';
import { SwipePager } from '../../../ui/SwipePager';

export default function ShopTabsLayout() {
  const { session } = useSession();
  const activePermissions = useStore(activeClientStore, (state) => state.permissions);
  const role = session?.account.role ?? 'client';
  const effectivePermissions = activePermissions ?? (session?.account.rbacRoleId ? (session.account.permissions ?? []) : null);
  const tabs = shopTabs(role, effectivePermissions);
  const { NavigationContent, descriptors } = useTabsWithTriggers({
    triggers: tabs.map(tab => ({ type: 'internal', name: tab.label, href: tab.route, activityEnabled: false })),
    backBehavior: 'history',
  });
  return <NavigationContent><ShopTabPages role={role} permissions={effectivePermissions} descriptors={descriptors} /></NavigationContent>;
}

function ShopTabPages({ role, permissions, descriptors }: { role: Role; permissions: RolePermission[] | null; descriptors: Record<string, TabsDescriptor> }) {
  const tabs = shopTabs(role, permissions);
  const { getTrigger, switchTab } = useTabTrigger({ name: tabs[0].label });
  const triggers = tabs.map(tab => getTrigger(tab.label));
  const focused = triggers.findIndex(trigger => trigger?.isFocused);
  const index = Math.max(focused, 0);

  return <ShopNavigation role={role}
    onTabChange={route => {
      const tab = tabs.find(item => item.route === route);
      if (tab) switchTab(tab.label, {});
    }}
    renderPager={({ openDrawer, onDrawerDrag, onDrawerCancel, reduceMotion, instantTab, wide, keyboardOffset }) => (
      <SwipePager index={index} reduceMotion={reduceMotion} instant={instantTab}
        onOpenDrawer={openDrawer} onDrawerDrag={onDrawerDrag} onDrawerCancel={onDrawerCancel}
        onSelect={next => switchTab(tabs[next].label, {})}
        pages={tabs.map((tab, tabIndex) => {
          const trigger = triggers[tabIndex];
          const key = trigger?.route?.key ?? (trigger?.type === 'internal' ? trigger.routeNode.route : undefined);
          return {
            key: tab.route,
            content: <ShopPagerPageContext.Provider value={{ route: tab.route, wide, keyboardOffset, openDrawer }}>
              {key && descriptors[key]?.render()}
            </ShopPagerPageContext.Provider>,
          };
        })} />
    )}
  />;
}
