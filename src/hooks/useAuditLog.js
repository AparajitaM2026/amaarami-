import { useQuery } from "@tanstack/react-query";
import { auditService } from "@/services/auditService";

/** The audit trail for the given filters, newest first. */
export function useAuditLog(filters) {
  return useQuery({
    queryKey: ["admin", "audit-log", filters],
    queryFn: () => auditService.list(filters),
  });
}

export default useAuditLog;