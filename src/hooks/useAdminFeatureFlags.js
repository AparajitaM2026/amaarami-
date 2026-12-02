import { useQuery } from "@tanstack/react-query";
import { featureFlagService } from "@/services/featureFlagService";

export const ADMIN_FLAGS_KEY = ["admin", "feature-flags"];

/** Every feature flag, for the admin table. */
export function useAdminFeatureFlags() {
  return useQuery({
    queryKey: ADMIN_FLAGS_KEY,
    queryFn: () => featureFlagService.listForAdmin(),
  });
}

export default useAdminFeatureFlags;