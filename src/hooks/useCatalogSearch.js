import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalogService";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";

export const searchKey = (params) => ["catalog", "search", params];

/** Ranked search; `q` under two characters never leaves the browser. */
export function useCatalogSearch(filters) {
  const { profileId, country, ready } = useDiscoveryContext();
  const q = String(filters?.q ?? "").trim();
  const params = { profileId, country, ...filters, q };
  return useQuery({
    queryKey: searchKey(params),
    queryFn: () => catalogService.search({ profileId, country, ...filters, q }),
    enabled: ready,
    placeholderData: (previous) => previous,
  });
}

export default useCatalogSearch;