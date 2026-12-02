import { useQuery } from "@tanstack/react-query";
import { integrationService } from "@/services/integrationService";

export const INTEGRATION_EVENTS_KEY = ["admin", "integration-events"];

/** Inbound provider events for the given filters, newest first. */
export function useIntegrationEvents(filters) {
  return useQuery({
    queryKey: ["admin", "integration-events", filters],
    queryFn: () => integrationService.listEvents(filters),
  });
}

export default useIntegrationEvents;