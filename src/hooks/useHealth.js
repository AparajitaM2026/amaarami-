import { useQuery } from "@tanstack/react-query";
import { systemService } from "@/services/systemService";

/** Backend health: { status, server_time, environment }. */
export function useHealth() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: () => systemService.getHealth(),
  });
}

export default useHealth;