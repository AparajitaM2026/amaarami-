import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { exportService } from "@/services/exportService";

const EXPORTS_KEY = ["admin", "exports"];

export function useExports(filters = {}) {
  return useQuery({
    queryKey: [...EXPORTS_KEY, filters],
    queryFn: () => exportService.list(filters),
  });
}

/** Runs an export, downloads the CSV and refreshes the history. */
export function useRunExport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entity_name, filters }) => {
      const result = await exportService.create({ entity_name, filters });
      exportService.download(result);
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: EXPORTS_KEY });
    },
  });
}