import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { consentService } from "@/services/consentService";

export const MY_CONSENTS_KEY = ["consents", "mine"];

/** The latest consent record per type. */
export function useMyConsents() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_CONSENTS_KEY,
    queryFn: () => consentService.listMine(),
    enabled: Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

export default useMyConsents;