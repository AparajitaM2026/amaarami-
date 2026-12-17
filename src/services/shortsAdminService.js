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
  reject: (short_id, reason) => admin("reject", { short_id, reason }),
  publish: (short_id) => admin("publish", { short_id }),
  archive: (short_id) => admin("archive", { short_id }),
  bulk: (ids, status) => admin("bulk", { ids, status }),
  stats: () => call("shorts_stats"),
};

export default shortsAdminService;