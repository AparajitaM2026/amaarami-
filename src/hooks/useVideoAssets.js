import { useQuery } from "@tanstack/react-query";
import { videoService } from "@/services/videoService";

export const videoAssetsKey = (filters) => ["catalogue", "video-assets", filters ?? {}];
export const ownerVideoKey = (ownerType, ownerId) => [
  "catalogue",
  "video-assets",
  ownerType,
  ownerId,
];

/** One owner's assets with their subtitle and audio tracks. */
export function useOwnerVideoAssets(ownerType, ownerId) {
  return useQuery({
    queryKey: ownerVideoKey(ownerType, ownerId),
    queryFn: () => videoService.listForOwner({ owner_type: ownerType, owner_id: ownerId }),
    enabled: Boolean(ownerType && ownerId),
  });
}

/** The whole asset library, for /admin/content/video-assets. */
export function useAllVideoAssets(filters) {
  return useQuery({
    queryKey: videoAssetsKey(filters),
    queryFn: () => videoService.list(filters),
    placeholderData: (previous) => previous,
  });
}

export default useOwnerVideoAssets;