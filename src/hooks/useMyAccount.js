import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { accountService } from "@/services/accountService";

export const MY_ACCOUNT_KEY = ["account", "mine"];

/** The signed-in user's account, billing company and market. */
export function useMyAccount({ enabled = true } = {}) {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_ACCOUNT_KEY,
    queryFn: () => accountService.getMine(),
    enabled: enabled && Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

export default useMyAccount;