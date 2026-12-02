import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { profileService } from "@/services/profileService";

export const MY_PROFILES_KEY = ["profiles", "mine"];

/** Every active profile on the signed-in user's account. */
export function useMyProfiles({ enabled = true } = {}) {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_PROFILES_KEY,
    queryFn: () => profileService.listMine(),
    enabled: enabled && Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

export default useMyProfiles;