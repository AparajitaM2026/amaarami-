import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shortsAdminService } from "@/services/shortsAdminService";

export const SHORTS_LIST_KEY = ["admin-shorts-list"];
export const SHORTS_OPTIONS_KEY = ["admin-shorts-options"];

export function useShortsList(filters) {
  return useQuery({
    queryKey: [...SHORTS_LIST_KEY, filters],
    queryFn: () => shortsAdminService.list(filters),
  });
}

export function useShortsOptions() {
  return useQuery({
    queryKey: SHORTS_OPTIONS_KEY,
    queryFn: () => shortsAdminService.options(),
    staleTime: 60000,
  });
}

export function useShortDetail(shortId) {
  return useQuery({
    queryKey: [...SHORTS_LIST_KEY, "detail", shortId],
    enabled: Boolean(shortId),
    queryFn: () => shortsAdminService.get(shortId),
  });
}

/** Any workflow action: one invalidation for every list and detail. */
export function useShortAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, payload }) => shortsAdminService[action](...payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHORTS_LIST_KEY });
    },
  });
}