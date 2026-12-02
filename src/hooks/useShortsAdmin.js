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

export function useShortStats(shortId, periodDays = 30) {
  return useQuery({
    queryKey: [...SHORTS_LIST_KEY, "stats", shortId, periodDays],
    enabled: Boolean(shortId),
    queryFn: () => shortsAdminService.stats({ short_id: shortId, period_days: periodDays }),
  });
}

/** Any workflow action: one invalidation for every list and detail. */
export function useShortAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, payload }) => {
      if (action === "feature") return shortsAdminService.feature(...payload);
      if (action === "reject") return shortsAdminService.reject(...payload);
      if (action === "publish") return shortsAdminService.publish(...payload);
      if (action === "submit") return shortsAdminService.submit(...payload);
      if (action === "bulk") return shortsAdminService.bulk(...payload);
      if (action === "addSubtitle") return shortsAdminService.addSubtitle(payload);
      return shortsAdminService[action](...payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHORTS_LIST_KEY });
    },
  });
}