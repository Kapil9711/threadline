import { createContext, useContext, type ComponentProps } from 'react';
import type { ShopTab } from '../features/navigation/shop-navigation';
import { Screen } from './Screen';

export const ShopPagerPageContext = createContext<{
  route: ShopTab['route'];
  wide: boolean;
  keyboardOffset: number;
  openDrawer: () => void;
} | null>(null);

export function ShopPagerPage({ children, ...screenProps }: Pick<ComponentProps<typeof Screen>,
  'children' | 'header' | 'keyboardAvoiding' | 'refreshing' | 'onRefresh' | 'onEndReached'>) {
  const page = useContext(ShopPagerPageContext);
  return <Screen {...screenProps} centered={false} edgeToEdge safeEdges={[]} keyboardOffset={page?.keyboardOffset}>
    {children}
  </Screen>;
}
