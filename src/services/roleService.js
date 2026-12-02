import { adapter } from "@/api/adapter";

/** Staff roles and the actions each one grants. */
export const roleService = {
  /** → ListResult<StaffRole + user_count> */
  list() {
    return adapter.functions.invoke("roles_list", {});
  },

  /** → { …role, permissions: [{ module, action }], user_count } */
  get(id) {
    return adapter.functions.invoke("role_get", { id });
  },

  /** → { …role, permissions } */
  create({ name, description, permissions }) {
    return adapter.functions.invoke("role_create", { name, description, permissions });
  },

  /** → { …role, permissions } — replaces the full grant set. */
  update({ id, name, description, permissions }) {
    return adapter.functions.invoke("role_update", { id, name, description, permissions });
  },

  /** → { id } */
  remove(id) {
    return adapter.functions.invoke("role_delete", { id });
  },
};

export default roleService;