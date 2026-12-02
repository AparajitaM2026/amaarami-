import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { deviceService } from "@/services/deviceService";

export const MY_DEVICES_KEY = ["devices", "mine"];

/** Devices registered to the signed-in user's account. */
export function useMyDevices() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_DEVICES_KEY,
    queryFn: () => deviceService.listMine(),
    enabled: Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

export default useMyDevices;