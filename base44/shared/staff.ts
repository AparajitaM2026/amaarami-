/**
 * Staff helpers shared by staff_assignRoles and staff_setStatus.
 *
 * Portable: no imports. The repository factory receives the Base44 client as an
 * argument (asServiceRole for writes) and both handlers use it, so neither
 * function carries its own copy.
 */

// ===== LOGIC (portable) =====
export function assertNotSelf(callerId, targetId, field = "roles") {
  if (callerId === targetId) {
    const error = new Error(`You cannot change your own ${field}.`);
    error.code = "forbidden";
    error.status = 403;
    throw error;
  }
}

/**
 * Refuses a change that would leave the platform with no active Super Admin.
 * `willRemainSuper` is true when the target keeps (or regains) the role.
 */
export function assertSuperAdminRemains({
  superRoleId,
  targetUserId,
  currentlySuper,
  willRemainSuper,
  assignments,
  users,
}) {
  if (!superRoleId || !currentlySuper || willRemainSuper) return;
  if (remainingSuperAdmins(superRoleId, assignments, users, targetUserId) === 0) {
    const error = new Error("At least one active Super Admin must remain.");
    error.code = "conflict";
    error.status = 409;
    throw error;
  }
}

// ===== REPOSITORY (Base44, injected client) =====
export function createStaffRepository(base44) {
  const users = base44.asServiceRole.entities.User;
  const roles = base44.asServiceRole.entities.StaffRole;
  const assignments = base44.asServiceRole.entities.StaffRoleAssignment;
  const permissions = base44.asServiceRole.entities.RolePermission;
  const auditLog = base44.asServiceRole.entities.AuditLog;

  return {
    async findUserById(id) {
      return users.get(id).catch(() => null);
    },
    async findUserByEmail(email) {
      const rows = await users.filter({ email }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async listAllUsers() {
      return users.filter({}, "-created_date", 500);
    },
    async listRoles() {
      return roles.filter({}, "name", 200);
    },
    async listAllAssignments() {
      return assignments.filter({}, "-created_date", 1000);
    },
    async listAssignments(userId) {
      return assignments.filter({ user_id: userId }, "-created_date", 200);
    },
    async listPermissionsByRoleIds(roleIds) {
      if (!roleIds.length) return [];
      return permissions.filter({ staff_role_id: { $in: roleIds } }, "-created_date", 500);
    },
    async deleteAssignment(id) {
      return assignments.delete(id);
    },
    async createAssignments(rows) {
      if (!rows.length) return [];
      return assignments.bulkCreate(rows);
    },
    async updateUser(id, patch) {
      return users.update(id, patch);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
    },
  };
}

// ===== SHARED READS =====
function toUserRows(users = []) {
  return users
    .map((row) => ({ id: row.id, name: row.full_name || row.email || row.id, email: row.email || "" }))
    .sort((left, right) => String(left.name).localeCompare(String(right.name)));
}

/**
 * The staff who can be assigned work: every StaffRoleAssignment joined to its
 * User. One query pair, shared by every handler that needs the assignee picker.
 * Never throws — a failed lookup returns [] so the caller still answers.
 */
export async function listStaffUsers(base44) {
  const db = base44.asServiceRole.entities;
  try {
    const assignments = await db.StaffRoleAssignment.list("-created_date", 500);
    const ids = [...new Set(assignments.map((row) => row.user_id).filter(Boolean))];
    const users = ids.length ? await db.User.filter({ id: { $in: ids } }, "-created_date", 500) : [];
    const rows = toUserRows(users);
    if (rows.length) return rows;
    // A fresh install has no assignments yet: the admins are the staff.
    return toUserRows(await db.User.filter({ role: "admin" }, "-created_date", 500));
  } catch {
    return [];
  }
}

/** Users by id as [{ id, name, email }]. Never throws. */
export async function listUsersByIds(base44, ids = []) {
  const unique = [...new Set((ids ?? []).filter(Boolean))];
  if (!unique.length) return [];
  try {
    const rows = await base44.asServiceRole.entities.User.filter(
      { id: { $in: unique } },
      "-created_date",
      500,
    );
    return toUserRows(rows);
  } catch {
    return [];
  }
}