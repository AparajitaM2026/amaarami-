import { usePublicSettings } from "@/hooks/usePublicSettings";

/**
 * The running environment, from SystemSetting "environment" (or the older
 * "app.environment"). Development until it loads, so a setting that is missing
 * reads as production — matching the backend.
 */
export function useEnvironment() {
  const query = usePublicSettings();
  const environment =
    query.data?.environment ?? query.data?.["app.environment"] ?? "production";
  return {
    environment,
    isProduction: environment === "production",
    isLoading: query.isPending,
  };
}

export default useEnvironment;