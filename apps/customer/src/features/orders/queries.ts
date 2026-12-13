import { useQuery } from '@tanstack/react-query';
import { getCustomerOrder, listCustomerOrders } from '../../api/customerApi';
import type { CustomerOrderTab } from '../../api/types';
import { useCustomerAuth } from '../auth/store';

export function useCustomerOrders(tab: CustomerOrderTab, page: number) {
  const token = useCustomerAuth((s) => s.session?.token);
  return useQuery({
    queryKey: ['customer-orders', token, tab, page],
    queryFn: () => listCustomerOrders(token!, { tab, page, pageSize: 15 }),
    enabled: Boolean(token),
    refetchOnMount: 'always',
  });
}

export function useCustomerOrder(id: string) {
  const token = useCustomerAuth((s) => s.session?.token);
  return useQuery({
    queryKey: ['customer-order', token, id],
    queryFn: () => getCustomerOrder(token!, id),
    enabled: Boolean(token && id),
    refetchOnMount: 'always',
  });
}
