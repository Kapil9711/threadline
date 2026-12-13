import { useStore } from 'zustand';
import { authStore } from './session';

export function useSession() {
  const session = useStore(authStore, (state) => state.session);
  const revision = useStore(authStore, (state) => state.revision);
  return { session, revision };
}
