import { useQuery } from "@tanstack/react-query";
import { messageService } from "@/services/messageService";

export const DEV_MAILBOX_KEY = ["admin", "dev-mailbox"];

/** Every simulated outbound message for the given filters. */
export function useDevMailbox(filters) {
  return useQuery({
    queryKey: ["admin", "dev-mailbox", filters],
    queryFn: () => messageService.listMailbox(filters),
  });
}

export default useDevMailbox;