import { useQuery } from "@tanstack/react-query";
import { catalogService } from "@/services/catalogService";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";

export const titleCatalogKey = (profileId, country, slug, titleId = "") => [
  "catalog",
  "title",
  profileId,
  country,
  slug || titleId,
];

/** One title's full detail page, already filtered for this profile. */
export function useCatalogTitle(slug, titleId = "") {
  const { profileId, country, ready } = useDiscoveryContext();
  return useQuery({
    queryKey: titleCatalogKey(profileId, country, slug, titleId),
    queryFn: () => catalogService.getTitle({ profileId, country, slug, titleId }),
    enabled: ready && Boolean(slug || titleId),
    retry: false,
  });
}

export default useCatalogTitle;