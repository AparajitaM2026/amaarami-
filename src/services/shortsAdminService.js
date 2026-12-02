import { adapter } from "@/api/adapter";

/** Admin side of Shorts. Every call goes through shorts_admin / shorts_stats. */
const call = (name, payload = {}) => adapter.functions.invoke(name, payload);

const admin = (action, input = {}) => call("shorts_admin", { action, input });

export const shortsAdminService = {
  options: () => admin("options"),
  list: (filters = {}) => admin("list", filters),
  get: (short_id) => admin("get", { short_id }),
  titles: (q = "") => admin("titles", { q }),
  save: (input) => admin(input.short_id ? "update" : "create", input),
  submit: (short_id, comment = "") => admin("submit", { short_id, comment }),
  approve: (short_id) => admin("approve", { short_id }),
  reject: (short_id, reason) => admin("reject", { short_id, reason }),
  publish: (short_id, publish_at) => admin("publish", { short_id, publish_at }),
  archive: (short_id) => admin("archive", { short_id }),
  bulk: (ids, status) => admin("bulk", { ids, status }),
  feature: (short_id, is_featured, featured_rank) =>
    admin("feature", { short_id, is_featured, featured_rank }),
  addSubtitle: (input) => admin("subtitle_add", input),
  stats: ({ short_id, period_days, short_type } = {}) =>
    call("shorts_stats", { short_id, period_days, short_type }),
  ensureOwnProduction: () => admin("own_production"),
};

export default shortsAdminService;