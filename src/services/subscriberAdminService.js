import { adapter } from "@/api/adapter";

/**
 * Admin subscriber management: the table, one account's detail and the audited
 * account actions. Every write is a backend function.
 */
export const subscriberAdminService = {
  list(filters = {}) {
    return adapter.functions.invoke("subscribers_list", filters);
  },

  get({ account_id, reveal = false, reason = "" }) {
    return adapter.functions.invoke("subscriber_get", { account_id, reveal, reason });
  },

  act({ account_id, action, reason }) {
    return adapter.functions.invoke("subscriber_action", { account_id, action, reason });
  },

  addNote({ account_id, body }) {
    return adapter.functions.invoke("accountNote_add", { account_id, body });
  },

  /** Revokes one registered device of the account. */
  revokeDevice(id) {
    return adapter.functions.invoke("admin_device_revoke", { id });
  },
};

export default subscriberAdminService;