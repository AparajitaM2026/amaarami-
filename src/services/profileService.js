import { adapter } from "@/api/adapter";

/** Profiles on the signed-in user's account, including the PIN operations. */
export const profileService = {
  /** → ListResult<Profile + avatar + pin_set> */
  listMine() {
    return adapter.functions.invoke("profiles_listMine", {});
  },

  /** → Profile */
  create(payload) {
    return adapter.functions.invoke("profile_create", payload);
  },

  /** → Profile */
  update({ id, ...patch }) {
    return adapter.functions.invoke("profile_update", { id, ...patch });
  },

  /** → { id } — soft delete; never the primary profile. */
  remove(id) {
    return adapter.functions.invoke("profile_delete", { id });
  },

  /** → { id, pin_set } */
  setPin({ id, pin }) {
    return adapter.functions.invoke("profile_setPin", { id, pin });
  },

  /** → { id, pin_set } */
  removePin({ id, current_pin }) {
    return adapter.functions.invoke("profile_removePin", { id, current_pin });
  },

  /** → { file_key, file_url } */
  uploadAvatar(file) {
    return adapter.files.upload(file);
  },

  /** → { verified, failed_attempts, locked_until } */
  verifyPin({ id, pin }) {
    return adapter.functions.invoke("profile_verifyPin", { id, pin });
  },
};

export default profileService;
