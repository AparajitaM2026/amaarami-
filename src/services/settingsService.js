import { adapter } from "@/api/adapter";

/** System settings: public reads, admin reads and writes, first-run seeding. */
export const settingsService = {
  /** → { key: parsed value } — public settings only. */
  getPublicSettings() {
    return adapter.functions.invoke("settings_getPublic", {});
  },

  /** → ListResult<SystemSetting> — { items, total, page, page_size } */
  listForAdmin() {
    return adapter.functions.invoke("settings_list", {});
  },

  /** → SystemSetting */
  upsert({ key, value, value_type, description, is_public }) {
    return adapter.functions.invoke("settings_upsert", {
      key,
      value,
      value_type,
      description,
      is_public,
    });
  },

  /** → { created: { settings, flags, providers } } */
  seedDefaults() {
    return adapter.functions.invoke("system_seedDefaults", {});
  },
};

export default settingsService;