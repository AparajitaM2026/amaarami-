import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalogService";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";

export const browseKey = (params) => ["catalog", "browse", params];

/** Movies or series, filtered by genre and sorted, with "load more" pages. */
export function useCatalogBrowse({ type, genreId = "", sort = "popular", page = 1 }) {
  const { profileId, country, ready } = useDiscoveryContext();
  const params = { profileId, country, type, genreId, sort, page };
  return useQuery({
    queryKey: browseKey(params),
    queryFn: () =>
      catalogService.browse({ profileId, country, type, genreId, sort, page }),
    enabled: ready && Boolean(type),
    placeholderData: (previous) => previous,
  });
}

export default useCatalogBrowse;