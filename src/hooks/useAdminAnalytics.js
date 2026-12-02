import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analyticsService } from "@/services/analyticsService";

const DASHBOARD_KEY = ["admin", "dashboard"];

export function useAdminDashboard(filters = {}) {
  return useQuery({
    queryKey: [...DASHBOARD_KEY, filters],
    queryFn: () => analyticsService.dashboard(filters),
  });
}

export function useRebuildSnapshots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (days) => analyticsService.rebuildSnapshots(days),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "cohorts"] });
    },
  });
}

export function useReport(filters = {}) {
  return useQuery({
    queryKey: ["admin", "reports", filters],
    queryFn: () => analyticsService.report(filters),
    enabled: Boolean(filters.report),
  });
}

export function useCohorts(months = 6) {
  return useQuery({
    queryKey: ["admin", "cohorts", months],
    queryFn: () => analyticsService.cohorts(months),
  });
}