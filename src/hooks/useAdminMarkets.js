import { useQuery } from "@tanstack/react-query";
import { marketService } from "@/services/marketService";

export const ADMIN_MARKETS_KEY = ["admin", "markets"];

/** Admin: every pricing market with its billing company. */
export function useAdminMarkets() {
  return useQuery({ queryKey: ADMIN_MARKETS_KEY, queryFn: () => marketService.listForAdmin() });
}

export default useAdminMarkets;