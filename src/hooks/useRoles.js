import { useQuery } from "@tanstack/react-query";
import { roleService } from "@/services/roleService";

export const ROLES_KEY = ["admin", "roles"];

/** Every staff role with its user count. */
export function useRoles() {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: () => roleService.list(),
  });
}

/** One role with its full grant set. */
export function useRole(roleId) {
  return useQuery({
    queryKey: ["admin", "roles", roleId],
    queryFn: () => roleService.get(roleId),
    enabled: Boolean(roleId),
  });
}

export default useRoles;