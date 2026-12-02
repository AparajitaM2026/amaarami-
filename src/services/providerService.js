import { adapter } from "@/api/adapter";

/** Provider registry. Simulators only — the mode can never leave "simulated". */
export const providerService = {
  /** → ListResult<ProviderConfig> — { items, total, page, page_size } */
  list() {
    return adapter.functions.invoke("providers_list", {});
  },

  /** → ProviderConfig */
  update({ capability, is_enabled, public_settings, mode }) {
    return adapter.functions.invoke("providerConfig_update", {
      capability,
      is_enabled,
      public_settings,
      mode,
    });
  },
};

export default providerService;