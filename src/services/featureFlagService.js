import { adapter } from "@/api/adapter";

/** Feature flags, per market for the app and in full for the admin table. */
export const featureFlagService = {
  /** → string[] — the keys switched on for that market. */
  getEnabledForMarket(market) {
    return adapter.functions.invoke("featureFlags_getForMarket", { market });
  },

  /** → ListResult<FeatureFlag> — { items, total, page, page_size } */
  listForAdmin() {
    return adapter.functions.invoke("featureFlags_list", {});
  },

  /** → FeatureFlag */
  upsert({ key, description, is_enabled, markets }) {
    return adapter.functions.invoke("featureFlag_upsert", {
      key,
      description,
      is_enabled,
      markets,
    });
  },
};

export default featureFlagService;