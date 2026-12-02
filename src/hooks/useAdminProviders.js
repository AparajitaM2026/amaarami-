import { useQuery } from "@tanstack/react-query";
import { providerService } from "@/services/providerService";

export const ADMIN_PROVIDERS_KEY = ["admin", "providers"];

/** The provider registry, one record per capability. */
export function useAdminProviders() {
  return useQuery({
    queryKey: ADMIN_PROVIDERS_KEY,
    queryFn: () => providerService.list(),
  });
}

export default useAdminProviders;