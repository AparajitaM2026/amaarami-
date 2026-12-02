import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { useCountry } from "@/hooks/useCountry";

/**
 * The two values every subscriber catalogue call needs: the active profile and
 * the simulated country. `ready` is false until both are known, so no call is
 * made with an empty profile id.
 */
export function useDiscoveryContext() {
  const { activeProfile } = useActiveProfile();
  const { country } = useCountry();
  const profileId = activeProfile?.id ?? "guest";
  return {
    profileId,
    country: country ?? "IN",
    ready: true,
    isKids: Boolean(activeProfile?.is_kids),
  };
}

export default useDiscoveryContext;