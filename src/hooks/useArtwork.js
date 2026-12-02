import { useQuery } from "@tanstack/react-query";
import { artworkService } from "@/services/artworkService";

export const artworkKey = (ownerType, ownerId) => ["catalogue", "artwork", ownerType, ownerId];

/** Every image for one owner. */
export function useArtwork(ownerType, ownerId) {
  return useQuery({
    queryKey: artworkKey(ownerType, ownerId),
    queryFn: () => artworkService.list({ owner_type: ownerType, owner_id: ownerId }),
    enabled: Boolean(ownerType && ownerId),
  });
}

export default useArtwork;