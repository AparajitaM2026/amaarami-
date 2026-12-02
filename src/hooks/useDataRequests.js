import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { dataRequestService } from "@/services/dataRequestService";

export const MY_REQUESTS_KEY = ["data-requests", "mine"];

/** The signed-in user's own privacy requests. */
export function useMyDataRequests() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_REQUESTS_KEY,
    queryFn: () => dataRequestService.listMine(),
    enabled: Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

export const ADMIN_REQUESTS_KEY = ["admin", "data-requests"];

/** Admin: every privacy request, optionally filtered by status. */
export function useAdminDataRequests(status = "") {
  return useQuery({
    queryKey: [...ADMIN_REQUESTS_KEY, status],
    queryFn: () => dataRequestService.listForAdmin({ status }),
  });
}

export default useMyDataRequests;