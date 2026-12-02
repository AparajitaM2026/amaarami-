import { useQuery } from "@tanstack/react-query";
import { settingsService } from "@/services/settingsService";

export const PUBLIC_SETTINGS_KEY = ["settings", "public"];

/** Public system settings as { key: parsed value }. */
export function usePublicSettings() {
  return useQuery({
    queryKey: PUBLIC_SETTINGS_KEY,
    queryFn: () => settingsService.getPublicSettings(),
    staleTime: 60_000,
  });
}

export default usePublicSettings;