import { adapter } from "@/api/adapter";

/** Translation bundles and the admin translation editor. */
export const I18N_KEY = ["i18n"];

export const i18nService = {
  /** → { language, version, entries: { key: text } } */
  bundle(language) {
    return adapter.functions.invoke("i18n_bundle", { language });
  },

  /** → { languages: [{ language, total, translated, reviewed, draft, missing }] } */
  stats() {
    return adapter.functions.invoke("i18n_admin", { action: "stats" });
  },

  /** → { items, total, counts } — the rows of one language. */
  rows({ language, search, status, page = 1, page_size = 50 }) {
    return adapter.functions.invoke("i18n_admin", {
      action: "list",
      language,
      search,
      status,
      page,
      page_size,
    });
  },

  /** → { language, key, value, status } */
  save({ language, key, value, status }) {
    return adapter.functions.invoke("i18n_admin", { action: "upsert", language, key, value, status });
  },

  /** Mark a set of keys reviewed in one language. → { reviewed } */
  review({ language, keys }) {
    return adapter.functions.invoke("i18n_admin", { action: "review", language, keys });
  },

  /** Machine translation of one batch of missing keys. → { translated, failed, generated } */
  generate({ language, entries, brand_name, batch_size = 100, only_missing = true }) {
    return adapter.functions.invoke("i18n_generateDrafts", {
      language,
      entries,
      brand_name,
      batch_size,
      only_missing,
    });
  },

  /** → { changes: [{ key, before, after, kind }], invalid: [{ key, reason }] } */
  importPreview({ language, entries }) {
    return adapter.functions.invoke("i18n_admin", {
      action: "import_preview",
      language,
      entries,
    });
  },

  /** → { applied, skipped } */
  importApply({ language, entries }) {
    return adapter.functions.invoke("i18n_admin", { action: "import_apply", language, entries });
  },
};

export default i18nService;