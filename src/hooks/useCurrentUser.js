import { useQuery } from "@tanstack/react-query";
import { authService } from "@/services/authService";

/** The signed-in user (null when anonymous). Cached for the whole session. */
export function useCurrentUser() {
  return useQuery({
    queryKey: ["auth", "current-user"],
    queryFn: () => authService.getCurrentUser(),
  });
}

export default useCurrentUser;