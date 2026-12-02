import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalogService";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";

export const homeKey = (profileId, country) => ["catalog", "home", profileId, country];

/** The home page: banners plus every row this profile may see. */
export function useCatalogHome() {
  const { profileId, country, ready } = useDiscoveryContext();
  return useQuery({
    queryKey: homeKey(profileId, country),
    queryFn: () => catalogService.getHome({ profileId, country }),
    enabled: ready,
  });
}

export default useCatalogHome;