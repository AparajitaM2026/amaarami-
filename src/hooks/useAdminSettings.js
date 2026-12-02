import { useQuery } from "@tanstack/react-query";
import { settingsService } from "@/services/settingsService";

export const ADMIN_SETTINGS_KEY = ["admin", "settings"];

/** Every system setting, for the admin table. */
export function useAdminSettings() {
  return useQuery({
    queryKey: ADMIN_SETTINGS_KEY,
    queryFn: () => settingsService.listForAdmin(),
  });
}

export default useAdminSettings;