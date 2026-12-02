import { useQuery } from "@tanstack/react-query";
import { avatarService } from "@/services/avatarService";

export const ADMIN_AVATARS_KEY = ["admin", "avatars"];

/** Admin: every avatar, inactive included. */
export function useAdminAvatars() {
  return useQuery({ queryKey: ADMIN_AVATARS_KEY, queryFn: () => avatarService.listForAdmin() });
}

export default useAdminAvatars;