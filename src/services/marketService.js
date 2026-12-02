import { adapter } from "@/api/adapter";

/** Pricing markets: the admin list/writes and the public country resolver. */
export const marketService = {
  /** Admin → ListResult<Market> with billing_entities */
  listForAdmin() {
    return adapter.functions.invoke("markets_list", {});
  },

  /** Admin → Market */
  upsert(payload) {
    return adapter.functions.invoke("market_upsert", payload);
  },

  /** Public → { country, market } */
  resolveForCountry(country) {
    return adapter.functions.invoke("market_resolveForCountry", { country });
  },
};

export default marketService;