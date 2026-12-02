import { useQuery } from "@tanstack/react-query";
import { homepageAdminService } from "@/services/homepageAdminService";

export const HOMEPAGE_ROWS_KEY = ["homepage", "rows"];
export const BANNERS_KEY = ["homepage", "banners"];

/** The configured home rows, in display order. */
export function useHomepageRows() {
  return useQuery({ queryKey: HOMEPAGE_ROWS_KEY, queryFn: () => homepageAdminService.listRows() });
}

/** Every hero banner. */
export function useBanners() {
  return useQuery({ queryKey: BANNERS_KEY, queryFn: () => homepageAdminService.listBanners() });
}

export default useHomepageRows;