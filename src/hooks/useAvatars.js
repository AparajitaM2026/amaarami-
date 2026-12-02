import { useQuery } from "@tanstack/react-query";
import { avatarService } from "@/services/avatarService";

/** Active avatars; kidsOnly limits the list to kids-safe art. */
export function useAvatars({ kidsOnly = false } = {}) {
  return useQuery({
    queryKey: ["avatars", kidsOnly ? "kids" : "all"],
    queryFn: () => avatarService.list({ kidsOnly }),
    staleTime: 5 * 60_000,
  });
}

export default useAvatars;