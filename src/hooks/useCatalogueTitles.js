import { useQuery } from "@tanstack/react-query";
import { catalogueService } from "@/services/catalogueService";

export const TITLES_KEY = ["catalogue", "titles"];
export const titlesKey = (filters) => ["catalogue", "titles", filters ?? {}];
export const titleKey = (id) => ["catalogue", "title", id];
export const PUBLISHING_QUEUE_KEY = ["catalogue", "publishing-queue"];

/** The title table for one type (movie or series) with its filters. */
export function useTitles(filters) {
  return useQuery({
    queryKey: titlesKey(filters),
    queryFn: () => catalogueService.listTitles(filters),
    placeholderData: (previous) => previous,
  });
}

/** One title with every related record the editor needs. */
export function useTitle(id) {
  return useQuery({
    queryKey: titleKey(id),
    queryFn: () => catalogueService.getTitle(id),
    enabled: Boolean(id),
  });
}

/** Titles waiting for review, oldest first. */
export function usePublishingQueue() {
  return useQuery({
    queryKey: PUBLISHING_QUEUE_KEY,
    queryFn: () => catalogueService.publishingQueue(),
  });
}

export default useTitles;