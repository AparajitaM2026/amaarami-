import { adapter } from "@/api/adapter";

/**
 * Staff access: who the caller is, what they may do, and how to set the system
 * roles up the first time.
 */
export const accessService = {
  /** → { is_staff, roles: string[], permissions: { module: [actions] } } */
  getMyAccess() {
    return adapter.functions.invoke("authz_getMyAccess", {});
  },

  /** → { created: { roles, grants, assignments } } — idempotent, owner only. */
  bootstrap() {
    return adapter.functions.invoke("authz_bootstrap", {});
  },

  /**
   * Super Admin only, development only: work as another staff role.
   * An empty `roleId` returns to the real access.
   * → { view_as_role, permissions }
   */
  setViewAs(roleId = "") {
    return adapter.functions.invoke("devViewAs_set", { role_id: roleId });
  },
};

export default accessService;