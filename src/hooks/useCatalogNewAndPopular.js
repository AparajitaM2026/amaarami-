import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalogService";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";

export const newPopularKey = (profileId, country, tab) => [
  "catalog",
  "new-and-popular",
  profileId,
  country,
  tab,
];

/** New, Coming Soon and Top 10 for this profile. */
export function useCatalogNewAndPopular(tab) {
  const { profileId, country, ready } = useDiscoveryContext();
  return useQuery({
    queryKey: newPopularKey(profileId, country, tab),
    queryFn: () => catalogService.newAndPopular({ profileId, country, tab }),
    enabled: ready && Boolean(tab),
  });
}

export default useCatalogNewAndPopular;