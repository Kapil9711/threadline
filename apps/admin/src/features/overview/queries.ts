import { useQuery } from '@tanstack/react-query';
import { overviewKey } from '../../api/keys';
import { requireToken } from '../../api/http';
import { useSession } from '../auth/use-session';
import { getOverview } from './api';

export function useOverview() {
  const { session, revision } = useSession();
  return useQuery({
    queryKey: overviewKey(revision),
    queryFn: ({ signal }) => getOverview(requireToken(session?.token), signal),
    enabled: session?.account.role === 'admin',
  });
}
