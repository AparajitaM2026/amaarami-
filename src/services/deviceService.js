import { adapter } from "@/api/adapter";

/** Devices registered to the signed-in user's account. */
export const deviceService = {
  /** → Device; forbidden when this device was revoked. */
  registerCurrent(payload) {
    return adapter.functions.invoke("devices_registerCurrent", payload);
  },

  /** → { revoked: number } */
  signOutAll() {
    return adapter.functions.invoke("devices_signOutAll", {});
  },
};

export default deviceService;