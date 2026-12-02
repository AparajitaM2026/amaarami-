import { useQuery } from "@tanstack/react-query";
import { collectionService } from "@/services/collectionService";

export const COLLECTIONS_KEY = ["catalogue", "collections"];
export const collectionKey = (id) => ["catalogue", "collection", id];

export function useCollections(filters) {
  return useQuery({
    queryKey: [...COLLECTIONS_KEY, filters ?? {}],
    queryFn: () => collectionService.list(filters),
    placeholderData: (previous) => previous,
  });
}

export function useCollection(id) {
  return useQuery({
    queryKey: collectionKey(id),
    queryFn: () => collectionService.get(id),
    enabled: Boolean(id),
  });
}