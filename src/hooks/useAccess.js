import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { accessService } from "@/services/accessService";
import { can } from "@/domain/permissions";

export const ACCESS_KEY = ["authz", "my-access"];

const EMPTY = { is_staff: false, roles: [], permissions: {} };

/**
 * The signed-in user's roles and permission map, cached per session.
 * Invalidate ACCESS_KEY after a role change so the UI follows.
 */
export function useAccess() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const query = useQuery({
    queryKey: ACCESS_KEY,
    queryFn: () => accessService.getMyAccess(),
    enabled: Boolean(isAuthenticated),
    staleTime: 5 * 60_000,
  });

  const access = query.data ?? EMPTY;

  return {
    isStaff: Boolean(access.is_staff),
    isSuperAdmin: Boolean(access.is_super_admin),
    /** The staff role a Super Admin is currently testing, or "" for real access. */
    viewAs: access.view_as_role ?? "",
    viewAsId: access.view_as_role_id ?? "",
    roles: Array.isArray(access.roles) ? access.roles : [],
    permissions: access.permissions ?? EMPTY.permissions,
    can: (module, action) => can(access.permissions, module, action),
    isLoading: isLoadingAuth || (Boolean(isAuthenticated) && query.isPending),
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

export default useAccess;