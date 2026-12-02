import { useQuery } from "@tanstack/react-query";
import { rightsService } from "@/services/rightsService";

export const LICENSORS_KEY = ["catalogue", "licensors"];
export const windowsKey = (filters) => ["catalogue", "licence-windows", filters ?? {}];
export const UNLICENSED_KEY = ["catalogue", "unlicensed-published"];

export function useLicensors(search = "") {
  return useQuery({
    queryKey: [...LICENSORS_KEY, search],
    queryFn: () => rightsService.listLicensors(search),
  });
}

export function useLicenceWindows(filters) {
  return useQuery({
    queryKey: windowsKey(filters),
    queryFn: () => rightsService.listWindows(filters),
    placeholderData: (previous) => previous,
  });
}

export function useUnlicensedPublished() {
  return useQuery({
    queryKey: UNLICENSED_KEY,
    queryFn: () => rightsService.unlicensedPublished(),
  });
}