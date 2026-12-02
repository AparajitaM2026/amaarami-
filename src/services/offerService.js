import { adapter } from "@/api/adapter";

/** Public offer landing data for /offer/:slug. */
export const offerService = {
  landing(slug) {
    return adapter.functions.invoke("campaign_getLanding", { slug });
  },
};

export default offerService;