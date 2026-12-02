import { adapter } from "@/api/adapter";

/** People with staff access: their roles, status and last sign-in. */
export const staffService = {
  /** → ListResult<staff row> */
  list() {
    return adapter.functions.invoke("staff_list", {});
  },

  /** → { user_id, roles, status } — replaces the role set. */
  assignRoles({ email, user_id, staff_role_ids }) {
    return adapter.functions.invoke("staff_assignRoles", { email, user_id, staff_role_ids });
  },

  /** → { user_id, status } */
  setStatus({ user_id, status }) {
    return adapter.functions.invoke("staff_setStatus", { user_id, status });
  },
};

export default staffService;