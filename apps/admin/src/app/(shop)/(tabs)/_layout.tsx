import { type TabsDescriptor, useTabTrigger, useTabsWithTriggers } from 'expo-router/ui';
import { useStore } from 'zustand';
import { useSession } from '../../../features/auth/use-session';
import type { Role, RolePermission } from '../../../api/types';
import { useFeatures } from '../../../features/access/queries';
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
  const features = useFeatures();
  const tabs = shopTabs(role, effectivePermissions, features.data);
  const pagerTabs = shopTabs(role, effectivePermissions, features.data, true);
  const { NavigationContent, descriptors } = useTabsWithTriggers({
    triggers: tabs.map(tab => ({ type: 'internal', name: tab.label, href: tab.route, activityEnabled: false })),
    backBehavior: 'history',
  });
  return <NavigationContent><ShopTabPages tabs={tabs} pagerTabs={pagerTabs} role={role} descriptors={descriptors} /></NavigationContent>;
}

function ShopTabPages({ tabs, pagerTabs, role, descriptors }: {
  tabs: ReturnType<typeof shopTabs>;
  pagerTabs: ReturnType<typeof shopTabs>;
  role: Role;
  descriptors: Record<string, TabsDescriptor>;
}) {
  const { getTrigger, switchTab } = useTabTrigger({ name: tabs[0]?.label ?? 'orders' });
  const allTriggers = tabs.map(tab => getTrigger(tab.label));
  const focusedTabIndex = Math.max(allTriggers.findIndex(trigger => trigger?.isFocused), 0);
  const focusedTab = tabs[focusedTabIndex];
  const pagerIndex = focusedTab ? pagerTabs.findIndex((t) => t.route === focusedTab.route) : -1;
  const pagerTriggers = pagerTabs.map(tab => getTrigger(tab.label));

  return <ShopNavigation role={role}
    onTabChange={route => {
      const tab = tabs.find(item => item.route === route);
      if (tab) switchTab(tab.label, {});
    }}
    renderPager={({ openDrawer, onDrawerDrag, onDrawerCancel, reduceMotion, instantTab, wide, keyboardOffset }) => {
      if (pagerIndex === -1 && focusedTab) {
        const trigger = allTriggers[focusedTabIndex];
        const key = trigger?.route?.key ?? (trigger?.type === 'internal' ? trigger.routeNode.route : undefined);
        return (
          <ShopPagerPageContext.Provider value={{ route: focusedTab.route, wide, keyboardOffset, openDrawer }}>
            {key && descriptors[key]?.render()}
          </ShopPagerPageContext.Provider>
        );
      }
      return (
        <SwipePager index={Math.max(pagerIndex, 0)} reduceMotion={reduceMotion} instant={instantTab}
          onOpenDrawer={openDrawer} onDrawerDrag={onDrawerDrag} onDrawerCancel={onDrawerCancel}
          onSelect={next => switchTab(pagerTabs[next].label, {})}
          pages={pagerTabs.map((tab, tabIndex) => {
            const trigger = pagerTriggers[tabIndex];
            const key = trigger?.route?.key ?? (trigger?.type === 'internal' ? trigger.routeNode.route : undefined);
            return {
              key: tab.route,
              content: <ShopPagerPageContext.Provider value={{ route: tab.route, wide, keyboardOffset, openDrawer }}>
                {key && descriptors[key]?.render()}
              </ShopPagerPageContext.Provider>,
            };
          })} />
      );
    }}
  />;
}
