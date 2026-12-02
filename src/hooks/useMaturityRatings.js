import { useQuery } from "@tanstack/react-query";
import { ratingService } from "@/services/ratingService";

export const MATURITY_RATINGS_KEY = ["maturity-ratings"];

/** Every maturity rating, lowest age first. */
export function useMaturityRatings() {
  return useQuery({
    queryKey: MATURITY_RATINGS_KEY,
    queryFn: () => ratingService.list(),
    staleTime: 10 * 60_000,
  });
}

export default useMaturityRatings;