import { useQuery } from "@tanstack/react-query";
import { featureFlagService } from "@/services/featureFlagService";
import { useCountry } from "@/hooks/useCountry";

/** True when the flag is on for the current market. False while it loads. */
export function useFeatureFlag(key) {
  const { country } = useCountry();
  const query = useQuery({
    queryKey: ["feature-flags", country],
    queryFn: () => featureFlagService.getEnabledForMarket(country),
    enabled: Boolean(country),
    staleTime: 60_000,
  });
  return (query.data ?? []).includes(key);
}

export default useFeatureFlag;