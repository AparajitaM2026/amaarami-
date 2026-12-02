import { useQuery } from "@tanstack/react-query";
import { staffService } from "@/services/staffService";

export const STAFF_KEY = ["admin", "staff"];

/** Everyone with staff access, their roles and status. */
export function useStaff() {
  return useQuery({
    queryKey: STAFF_KEY,
    queryFn: () => staffService.list(),
  });
}

export default useStaff;