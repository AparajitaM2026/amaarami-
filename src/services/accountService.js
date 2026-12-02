import { adapter } from "@/api/adapter";

/** The subscriber's account: bootstrap after sign-in, read, edit, admin lookup. */
export const accountService = {
  /** → { account, profiles } — idempotent. */
  bootstrap({ dev_country, consents } = {}) {
    return adapter.functions.invoke("account_bootstrap", { dev_country, consents });
  },

  /** → { account, billing_entity_name, market, member_since, … } */
  getMine() {
    return adapter.functions.invoke("account_getMine", {});
  },

  /** → the updated user */
  updateMe({ full_name, phone, preferred_language }) {
    return adapter.functions.invoke("account_updateMe", { full_name, phone, preferred_language });
  },

  /** Admin support view: → { user, account, billing, profiles, devices } */
  lookupByEmail(email) {
    return adapter.functions.invoke("admin_accountLookup", { email });
  },

  /** Live playback sessions of one account (Admin → Profiles & Devices). */
  listStreams: (accountId) => adapter.functions.invoke("admin_streams_list", { account_id: accountId }),

  endStream: (sessionId) => adapter.functions.invoke("admin_stream_end", { session_id: sessionId }),
};

export default accountService;