import { useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { overviewKey } from '../../api/keys';
import { requireToken } from '../../api/http';
import { useSession } from '../auth/use-session';
import { getOverview } from './api';
import { activeClientStore } from '../access/store';

export function useOverview() {
  const { session, revision } = useSession();
  const selectedClientId = useStore(activeClientStore, (state) => state.client?.id);
  const clientId = session?.account.role === 'admin' ? selectedClientId : session?.account.clientId ?? undefined;
  return useQuery({
    queryKey: overviewKey(revision, clientId),
    queryFn: ({ signal }) => getOverview(requireToken(session?.token), signal),
    enabled: !!session && (session.account.role !== 'admin' || !!clientId),
  });
}
