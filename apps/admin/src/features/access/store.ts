import { createStore } from 'zustand/vanilla';
import type { Account, Client, PermissionAction, RolePermission } from '../../api/types';

type ActiveClientState = {
  client: Client | null;
  permissions: RolePermission[] | null;
  selectClient: (client: Client, permissions: RolePermission[]) => void;
  clearClient: () => void;
};

export const activeClientStore = createStore<ActiveClientState>((set) => ({
  client: null,
  permissions: null,
  selectClient: (client, permissions) => set({ client, permissions }),
  clearClient: () => set({ client: null, permissions: null }),
}));

export function hasPermission(
  account: Account | null | undefined,
  activeClientPermissions: RolePermission[] | null,
  featureKey: string,
  action: PermissionAction,
): boolean {
  if (!account) return false;
  if (activeClientPermissions !== null) {
    return activeClientPermissions.some((item) => item.featureKey === featureKey && item[action]);
  }
  if (account.role === 'admin') return true;
  return (account.permissions ?? []).some((item) => item.featureKey === featureKey && item[action]);
}
