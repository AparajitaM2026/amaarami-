import { PERMISSION_ACTION } from "@/domain/enums";

/**
 * Permission helpers the UI uses to hide what a user cannot do.
 *
 * The same rule lives in base44/shared/authz.ts and is enforced by every
 * backend function — this copy is for usability only.
 */

export const ALL_ACTIONS = PERMISSION_ACTION;

export const EMPTY_PERMISSIONS = Object.freeze({});

/** can(permissionMap, module, action) → true when that grant is held. */
export function can(permissionMap, module, action) {
  const actions = permissionMap?.[module];
  return Array.isArray(actions) ? actions.includes(action) : false;
}

/** The map as the flat [{ module, action }] list the role editor works with. */
export function permissionsToRows(permissionMap) {
  return Object.entries(permissionMap ?? {}).flatMap(([module, actions]) =>
    (Array.isArray(actions) ? actions : []).map((action) => ({ module, action })),
  );
}

/** The flat list back into { module: [actions] }. */
export function rowsToPermissions(rows) {
  const map = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!map[row.module]) map[row.module] = [];
    if (!map[row.module].includes(row.action)) map[row.module].push(row.action);
  }
  return map;
}

export default can;