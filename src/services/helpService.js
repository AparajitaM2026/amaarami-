import { adapter } from "@/api/adapter";

const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

/** Help centre — public reads and the staff editor. */
export const helpService = {
  home: () => call("help_home"),
  search: (query, limit, category) => call("help_search", { query, limit, category }),
  article: (slug) => call("help_article", { slug }),
  vote: (slug, vote) => call("help_vote", { slug, vote }),
  adminList: () => call("help_admin", { action: "list" }),
  upsertArticle: (payload) => call("help_admin", { action: "upsert", ...payload }),
  setStatus: (id, status) => call("help_admin", { action: "status", id, status }),
  upsertCategory: (payload) => call("help_admin", { action: "category_upsert", ...payload }),
};

export default helpService;