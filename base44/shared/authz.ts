/**
 * Staff authorisation — portable.
 *
 * Shared by every admin function and by authz_getMyAccess / authz_bootstrap /
 * roles_* / staff_*. Portable: no Base44 import. Every function that touches
 * records receives a repository object, so the Node.js API reuses this file
 * untouched.
 *
 * Rules
 * - The Base44 app owner (User.role === "admin") is always Super Admin.
 * - A user whose status is not active, or whose user_type is not staff
 *   (owner excepted), has no permissions.
 * - A missing status field is treated as active: records created before P04
 *   have no status, and they are not suspended accounts.
 */

/** Must equal the sidebar keys in src/config/adminNav.js. */
export const ALL_MODULES = Object.freeze([
  "dashboard",
  "titles",
  "series",
  "collections",
  "people",
  "genres_tags",
  "video_assets",
  "rights",
  "publishing",
  "homepage_rows",
  "banners",
  "live_channels",
  "shorts",
  "subscribers",
  "profiles_devices",
  "support_tickets",
  "canned_replies",
  "help_articles",
  "data_requests",
  "plans",
  "subscriptions",
  "transactions",
  "invoices",
  "refunds",
  "coupons",
  "campaigns",
  "content_requests",
  "notifications",
  "templates",
  "broadcasts",
  "analytics",
  "reports",
  "exports",
  "staff_roles",
  "translations",
  "settings",
  "feature_flags",
  "providers",
  "integration_events",
  "audit_log",
  "dev_mailbox",
]);

export const ALL_ACTIONS = Object.freeze([
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "export",
]);

/**
 * Support and engagement permissions, on the existing module · action model:
 *
 *   support.tickets.view            → support_tickets · view
 *   support.tickets.reply / assign  → support_tickets · edit
 *   support.tickets.manage_settings → support_tickets · approve
 *   help.articles.manage            → help_articles · create/edit/delete
 *   notifications.templates.manage  → templates · edit
 *   notifications.broadcast.create  → broadcasts · create
 *   notifications.broadcast.send    → broadcasts · approve
 *   content_requests.view / manage  → content_requests · view / edit
 *
 * Shorts (vertical clips), on the same model:
 *
 *   shorts.view    → shorts · view
 *   shorts.manage  → shorts · create / edit
 *   shorts.publish → shorts · approve
 */

export const SUPER_ADMIN_ROLE = "Super Admin";

export const USER_STATUS = Object.freeze(["active", "suspended", "deleted"]);

const GRANTABLE_STATUS = Object.freeze(["active", "suspended"]);

export class AuthzError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function forbidden(message = "You do not have access to this.") {
  return new AuthzError("forbidden", message, 403);
}

export function unauthenticated(message = "Sign in to continue.") {
  return new AuthzError("unauthenticated", message, 401);
}

export function conflict(message = "That action would lock the platform out.") {
  return new AuthzError("conflict", message, 409);
}

export function notFound(message = "Not found.") {
  return new AuthzError("not_found", message, 404);
}

export function validation(message = "Check the details and try again.") {
  return new AuthzError("validation", message, 400);
}

/** The response shape a handler returns for an AuthzError, or null. */
export function authzFailure(error) {
  if (!(error instanceof AuthzError)) return null;
  return {
    status: error.status,
    body: { ok: false, error: { code: error.code, message: error.message } },
  };
}

export function isOwner(user) {
  return user?.role === "admin";
}

export function userStatus(user) {
  return user?.status ?? "active";
}

export function isActiveStaff(user) {
  if (!user) return false;
  if (isOwner(user)) return true;
  return user.user_type === "staff" && userStatus(user) === "active";
}

/** Super Admin: every module, every action. */
export function fullPermissions() {
  const map = {};
  for (const module of ALL_MODULES) map[module] = [...ALL_ACTIONS];
  return map;
}

/**
 * resolvePermissions(assignments, rolePermissions) → { module: [actions] }
 * Only grants belonging to one of the user's assigned roles count.
 */
export function resolvePermissions(assignments, rolePermissions) {
  const roleIds = new Set(
    (Array.isArray(assignments) ? assignments : []).map((row) => row.staff_role_id),
  );
  const map = {};
  for (const grant of Array.isArray(rolePermissions) ? rolePermissions : []) {
    if (!roleIds.has(grant.staff_role_id)) continue;
    if (!ALL_MODULES.includes(grant.module)) continue;
    if (!ALL_ACTIONS.includes(grant.action)) continue;
    if (!map[grant.module]) map[grant.module] = [];
    if (!map[grant.module].includes(grant.action)) map[grant.module].push(grant.action);
  }
  for (const module of Object.keys(map)) {
    map[module].sort((left, right) => ALL_ACTIONS.indexOf(left) - ALL_ACTIONS.indexOf(right));
  }
  return map;
}

export function can(permissionMap, module, action) {
  const actions = permissionMap?.[module];
  return Array.isArray(actions) ? actions.includes(action) : false;
}

/** The permission map for a user record, before any repository call. */
export function permissionsForUser(user, assignments, rolePermissions) {
  if (isOwner(user)) return fullPermissions();
  if (!isActiveStaff(user)) return {};
  return resolvePermissions(assignments, rolePermissions);
}

/* ---------------------------- view as role (dev) -------------------------- */

/** View-as-role is a development tool: any other environment ignores it. */
export const VIEW_AS_ENVIRONMENT = "development";

export function viewAsRoleIdOf(user) {
  return String(user?.view_as_role_id ?? "");
}

/**
 * getEnvironment(base44) → "development" | "production"
 *
 * The one reader of the running environment. Reads SystemSetting "environment"
 * (the older key "app.environment" is still honoured), and treats a missing row
 * or a failed read as "production", so view-as is off by default and an access
 * check is never blocked by it.
 */
export async function getEnvironment(base44) {
  try {
    const settings = base44.asServiceRole.entities.SystemSetting;
    const read = async (key) => {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return String(rows[0]?.value ?? "").trim().toLowerCase();
    };
    const value = (await read("environment")) || (await read("app.environment"));
    return value || "production";
  } catch {
    return "production";
  }
}

/** The role a Super Admin is viewing as, or "" — owner only, development only. */
export async function resolveViewAsRoleId(repo, user) {
  if (!isOwner(user) || !viewAsRoleIdOf(user)) return "";
  let environment = "production";
  try {
    environment = (await repo.getEnvironment?.()) || "production";
  } catch {
    environment = "production";
  }
  return environment === VIEW_AS_ENVIRONMENT ? viewAsRoleIdOf(user) : "";
}

/** The permission map the viewed role grants — exactly what a real holder sees. */
export async function viewAsPermissions(repo, roleId) {
  const rolePermissions = await repo.listPermissionsByRoleIds([roleId]);
  return resolvePermissions([{ staff_role_id: roleId }], rolePermissions);
}

/**
 * requirePermission(repo, user, module, action) → permission map
 *
 * repo: { listAssignments(user_id), listPermissionsByRoleIds(role_ids) }
 * Throws AuthzError unauthenticated (401) or forbidden (403).
 */
export async function requirePermission(repo, user, module, action) {
  if (!user) throw unauthenticated();
  // A Super Admin viewing as a role is checked as that role — in the backend,
  // for every protected function, not just in the UI.
  const viewedRoleId = await resolveViewAsRoleId(repo, user);
  if (viewedRoleId) {
    const map = await viewAsPermissions(repo, viewedRoleId);
    if (!can(map, module, action)) {
      throw forbidden(`This needs the ${module} · ${action} permission.`);
    }
    return map;
  }
  if (isOwner(user)) return fullPermissions();
  if (!isActiveStaff(user)) {
    throw forbidden(
      userStatus(user) !== "active"
        ? "This account is not active."
        : "Staff access is required.",
    );
  }
  const assignments = await repo.listAssignments(user.id);
  const roleIds = assignments.map((row) => row.staff_role_id).filter(Boolean);
  const rolePermissions = await repo.listPermissionsByRoleIds(roleIds);
  const map = resolvePermissions(assignments, rolePermissions);
  if (!can(map, module, action)) {
    throw forbidden(`This needs the ${module} · ${action} permission.`);
  }
  return map;
}

/**
 * The repository requirePermission expects. The client is injected, so this
 * module still imports nothing from Base44.
 */
export function createAuthzRepository(base44) {
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  const roles = base44.asServiceRole.entities.StaffRole;
  return {
    /** The running environment, via the one shared reader. */
    getEnvironment: () => getEnvironment(base44),
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async listPermissionsByRoleIds(roleIds) {
      if (!roleIds.length) return [];
      return permissions.filter({ staff_role_id: { $in: roleIds } }, "-created_date", 500);
    },
    async listRolesByIds(roleIds) {
      if (!roleIds.length) return [];
      return roles.filter({ id: { $in: roleIds } }, "name", 100);
    },
  };
}

/**
 * A cached permission check for functions whose module or action depends on the
 * record being touched (a title's type, a status transition).
 *
 * const guard = createPermissionGuard(base44, user);
 * await guard(moduleForType(title.type), "approve");
 */
/** A non-throwing permission check, for masking and for hiding cards. */
export async function hasPermission(repo, user, module, action) {
  try {
    await requirePermission(repo, user, module, action);
    return true;
  } catch {
    return false;
  }
}

export function createPermissionGuard(base44, user) {
  const cache = new Map();
  return (module, action) => {
    const key = `${module}:${action}`;
    if (!cache.has(key)) {
      cache.set(key, requirePermission(createAuthzRepository(base44), user, module, action));
    }
    return cache.get(key);
  };
}

/* ===========================================================================
 * Roles
 * ======================================================================== */

const grant = (modules, actions) => ({ modules, actions });

/** The six system roles authz_bootstrap creates. */
export const SYSTEM_ROLES = Object.freeze([
  {
    name: SUPER_ADMIN_ROLE,
    description: "Full access to every module and every action.",
    is_system: true,
    all_grants: true,
    grants: [],
  },
  {
    name: "Content Manager",
    description: "Builds and maintains the catalogue and the homepage.",
    is_system: true,
    all_grants: false,
    grants: [
      grant(
        ["titles", "series", "collections", "people", "genres_tags", "homepage_rows", "banners"],
        ["view", "create", "edit", "delete"],
      ),
      grant(["video_assets", "rights"], ["view", "create", "edit"]),
      grant(["live_channels"], ["view", "create", "edit"]),
      grant(["shorts"], ["view", "create", "edit"]),
      grant(["publishing", "dashboard", "analytics"], ["view"]),
      grant(["help_articles"], ["view", "create", "edit", "delete"]),
      grant(["content_requests"], ["view", "edit"]),
      grant(["live_channels"], ["view"]),
    ],
  },
  {
    name: "Content Reviewer",
    description: "Reviews catalogue changes and approves publishing.",
    is_system: true,
    all_grants: false,
    grants: [
      grant(
        [
          "titles",
          "series",
          "collections",
          "people",
          "genres_tags",
          "video_assets",
          "rights",
          "homepage_rows",
          "banners",
          "dashboard",
        ],
        ["view"],
      ),
      grant(["publishing"], ["view", "approve"]),
      grant(["titles", "series"], ["approve"]),
      grant(["shorts"], ["view", "approve"]),
    ],
  },
  {
    name: "Finance Manager",
    description: "Owns pricing, billing, refunds and the finance reports.",
    is_system: true,
    all_grants: false,
    grants: [
      grant(
        ["dashboard", "subscribers", "subscriptions", "providers", "integration_events", "support_tickets"],
        ["view"],
      ),
      grant(["plans", "coupons", "campaigns"], ["view", "create", "edit", "delete"]),
      grant(["transactions", "invoices", "analytics", "reports"], ["view", "export"]),
      grant(["refunds"], ["view", "create", "edit", "approve"]),
      grant(["exports"], ["view", "create"]),
    ],
  },
  {
    name: "Support Agent",
    description: "Helps subscribers with their account and their tickets.",
    is_system: true,
    all_grants: false,
    grants: [
      grant(
        ["dashboard", "subscriptions", "transactions", "invoices", "notifications", "titles", "series"],
        ["view"],
      ),
      grant(["subscribers", "profiles_devices", "data_requests"], ["view", "edit"]),
      grant(["support_tickets"], ["view", "create", "edit"]),
      grant(["canned_replies"], ["view", "create", "edit"]),
      grant(["help_articles"], ["view", "create", "edit", "delete"]),
      grant(["content_requests"], ["view", "edit"]),
      grant(["live_channels", "shorts"], ["view"]),
    ],
  },
  {
    name: "Analyst",
    description: "Reads the numbers and exports the reports.",
    is_system: true,
    all_grants: false,
    grants: [
      grant(["dashboard", "analytics", "reports"], ["view", "export"]),
      grant(["titles", "series", "plans", "coupons", "campaigns"], ["view"]),
      grant(["support_tickets", "content_requests", "live_channels", "shorts"], ["view"]),
      grant(["exports"], ["view", "create"]),
    ],
  },
]);

/** The (module, action) rows one system role definition stands for. */
export function grantsForDefinition(definition) {
  if (definition.all_grants) {
    return ALL_MODULES.flatMap((module) => ALL_ACTIONS.map((action) => ({ module, action })));
  }
  const rows = [];
  for (const block of definition.grants ?? []) {
    for (const module of block.modules) {
      for (const action of block.actions) {
        rows.push({ module, action });
      }
    }
  }
  return rows;
}

/** Validates and de-duplicates the permission list a client sends. */
export function normalizePermissions(input) {
  const rows = Array.isArray(input) ? input : [];
  const seen = new Set();
  const result = [];
  for (const row of rows) {
    const module = String(row?.module ?? "");
    const action = String(row?.action ?? "");
    if (!ALL_MODULES.includes(module)) throw validation(`Unknown module: ${module || "(empty)"}.`);
    if (!ALL_ACTIONS.includes(action)) throw validation(`Unknown action: ${action || "(empty)"}.`);
    const key = `${module}:${action}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ module, action });
  }
  return result;
}

/** { name, description, permissions } with every rule from the prompt applied. */
export function normalizeRoleInput(input) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("A role name is required.");
  if (name.length > 60) throw validation("Role names are limited to 60 characters.");
  const description = String(input?.description ?? "").trim().slice(0, 300);
  const permissions = normalizePermissions(input?.permissions);
  return { name, description, permissions };
}

export function normalizeStaffStatus(input) {
  const status = String(input?.status ?? "");
  if (!GRANTABLE_STATUS.includes(status)) {
    throw validation("Status must be active or suspended.");
  }
  return status;
}

/** A permission map as the flat [{ module, action }] list the editor uses. */
export function permissionsToRows(permissionMap) {
  return Object.entries(permissionMap ?? {}).flatMap(([module, actions]) =>
    (Array.isArray(actions) ? actions : []).map((action) => ({ module, action })),
  );
}

/**
 * How many active Super Admins would remain if `targetUserId` stopped being
 * one — counting the Base44 owner, who is always a Super Admin.
 */
export function remainingSuperAdmins(superRoleId, assignments, users, targetUserId) {
  const holderIds = new Set(
    (Array.isArray(assignments) ? assignments : [])
      .filter((row) => row.staff_role_id === superRoleId && row.user_id !== targetUserId)
      .map((row) => row.user_id),
  );
  const active = (Array.isArray(users) ? users : []).filter(
    (user) =>
      user.id !== targetUserId &&
      (isOwner(user) || (holderIds.has(user.id) && userStatus(user) === "active")),
  );
  return active.length;
}