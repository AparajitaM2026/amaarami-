import { useQuery } from "@tanstack/react-query";
import { catalogueService } from "@/services/catalogueService";

export const CATALOGUE_REFERENCE_KEY = ["catalogue", "reference"];
export const GENRES_KEY = ["catalogue", "genres"];
export const TAGS_KEY = ["catalogue", "tags"];
export const LANGUAGES_KEY = ["catalogue", "languages"];

/** Languages, for every language selector. */
export function useLanguages(options = {}) {
  return useQuery({
    queryKey: LANGUAGES_KEY,
    queryFn: () => catalogueService.listLanguages(),
    staleTime: 5 * 60_000,
    ...options,
  });
}

/** Genres in display order. */
export function useGenres(options = {}) {
  return useQuery({
    queryKey: GENRES_KEY,
    queryFn: () => catalogueService.listGenres(),
    staleTime: 5 * 60_000,
    ...options,
  });
}

/** Tags, optionally one type. */
export function useTags(options = {}) {
  return useQuery({
    queryKey: TAGS_KEY,
    queryFn: () => catalogueService.listTags(),
    staleTime: 5 * 60_000,
    ...options,
  });
}

export default useGenres;