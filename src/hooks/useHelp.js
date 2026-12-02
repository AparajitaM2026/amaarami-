import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { helpService } from "@/services/helpService";

const KEY = ["help"];

export function useHelpHome() {
  return useQuery({ queryKey: [...KEY, "home"], queryFn: () => helpService.home() });
}

/** The search box: 300 ms after typing, the query runs. */
export function useHelpSearch(query, { limit = 20, enabled = true, category = "" } = {}) {
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const trimmed = String(debounced ?? "").trim();
  return useQuery({
    queryKey: [...KEY, "search", trimmed, limit, category],
    queryFn: () => helpService.search(trimmed, limit, category || undefined),
    enabled: enabled && (trimmed.length > 0 || Boolean(category)),
  });
}

/** Every article in one category (empty query = the whole category). */
export function useCategoryArticles(category) {
  return useQuery({
    queryKey: [...KEY, "category", category],
    queryFn: () => helpService.search("", 20, category),
    enabled: Boolean(category),
  });
}

export function useHelpArticle(slug) {
  return useQuery({
    queryKey: [...KEY, "article", slug],
    queryFn: () => helpService.article(slug),
    enabled: Boolean(slug),
    retry: false,
  });
}

export function useHelpVote(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vote) => helpService.vote(slug, vote),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...KEY, "article", slug] });
    },
  });
}

export function useHelpAdmin() {
  return useQuery({ queryKey: [...KEY, "admin"], queryFn: () => helpService.adminList() });
}

export function useHelpAdminMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: [...KEY, "admin"] });
  const upsert = useMutation({ mutationFn: (payload) => helpService.upsertArticle(payload), onSuccess: invalidate });
  const setStatus = useMutation({
    mutationFn: ({ id, status }) => helpService.setStatus(id, status),
    onSuccess: invalidate,
  });
  const category = useMutation({
    mutationFn: (payload) => helpService.upsertCategory(payload),
    onSuccess: invalidate,
  });
  return { upsert, setStatus, category };
}

export default useHelpHome;