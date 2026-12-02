import { adapter } from "@/api/adapter";

/** Devices registered to the signed-in user's account. */
export const deviceService = {
  /** → Device; forbidden when this device was revoked. */
  registerCurrent(payload) {
    return adapter.functions.invoke("devices_registerCurrent", payload);
  },

  /** → ListResult<Device> */
  listMine() {
    return adapter.functions.invoke("devices_listMine", {});
  },

  /** → Device */
  revoke(id) {
    return adapter.functions.invoke("device_revoke", { id });
  },

  /** → { revoked: number } */
  signOutAll(device_key) {
    return adapter.functions.invoke("devices_signOutAll", { device_key });
  },

  /** Admin → Device */
  revokeForAdmin(id) {
    return adapter.functions.invoke("admin_device_revoke", { id });
  },
};

export default deviceService;