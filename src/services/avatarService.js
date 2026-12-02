import { adapter } from "@/api/adapter";

/** The avatar picker's options, and the admin screen's writes. */
export const avatarService = {
  /** → ListResult<Avatar> */
  list({ kidsOnly = false } = {}) {
    return adapter.functions.invoke("avatars_list", { kids_only: kidsOnly });
  },

  /** Admin → ListResult<Avatar> (inactive included) */
  listForAdmin() {
    return adapter.functions.invoke("admin_avatars_list", {});
  },

  /** Admin → Avatar */
  upsert(payload) {
    return adapter.functions.invoke("admin_avatar_upsert", payload);
  },
};

export default avatarService;