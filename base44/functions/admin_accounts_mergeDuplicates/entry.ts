import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  DEFAULT_PROFILE_LIMIT,
  duplicateProfileGroups,
  failureResponse,
  isActiveProfile,
  profilesOverLimit,
  readBody,
} from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";

/**
 * admin_accounts_mergeDuplicates — one user, one account.
 *
 * Finds Account rows that belong to the same user (same owner id, or two owners
 * with the same email) and merges each duplicate into the account of record:
 * the one that has subscriptions, transactions or profiles; when both do, the
 * oldest. Profiles, devices, progress, notes, transactions and subscriptions
 * move to the kept account, the duplicate is marked "merged" with merged_into
 * (never deleted), and the merge is audited.
 *
 * Contract: POST /api/v1/admin/accounts/merge-duplicates
 * Permission: subscribers.edit
 */

// ===== LOGIC (portable) =====
const MOVED_COLLECTIONS = Object.freeze([
  "Profile",
  "Device",
  "AccountNote",
  "Transaction",
  "Subscription",
  "PaymentMethod",
  "PlaybackSession",
  "CouponRedemption",
]);

/** How much real history an account carries — the merge keeps the richest one. */
export function accountWeight({ subscriptions = [], transactions = [], profiles = [] }) {
  return subscriptions.length + transactions.length + profiles.length;
}

export function pickKeeper(accounts, activity) {
  const scored = accounts.map((account) => ({
    account,
    weight: accountWeight(activity(account.id)),
    created: String(account.created_date ?? ""),
  }));
  const withHistory = scored.filter((row) => row.weight > 0);
  const pool = withHistory.length ? withHistory : scored;
  return pool.sort((left, right) => {
    if (right.weight !== left.weight) return right.weight - left.weight;
    return left.created.localeCompare(right.created);
  })[0].account;
}

/** Where a profile's history lives, and the column that identifies one entry. */
const PROFILE_HISTORY = Object.freeze([
  { entity: "PlaybackProgress", key: (row) => `${row.title_id}|${row.episode_id ?? ""}` },
  { entity: "WatchlistItem", key: (row) => String(row.title_id ?? "") },
  { entity: "Rating", key: (row) => String(row.title_id ?? "") },
]);

/**
 * One profile per name, and never more than the account's profile limit.
 *
 * Same-named profiles collapse into the one with more watch history: the other
 * one's progress, My List and ratings move across (an entry the keeper already
 * has is dropped, never duplicated) and the emptied duplicate is deleted.
 * Anything still over the limit is archived, most recently used kept first.
 */
export async function consolidateProfiles(repo, { accountId, maxProfiles, now }) {
  const rows = await repo.listBy("Profile", { account_id: accountId });
  const active = rows.filter(isActiveProfile);
  if (!active.length) return { merged: [], archived: [] };

  const history = {};
  for (const { entity } of PROFILE_HISTORY) {
    history[entity] = await repo.listBy(entity, { profile_id: { $in: active.map((row) => row.id) } });
  }
  const countsOf = (profile) => ({
    progress: history.PlaybackProgress.filter((row) => row.profile_id === profile.id).length,
    watchlist: history.WatchlistItem.filter((row) => row.profile_id === profile.id).length,
    ratings: history.Rating.filter((row) => row.profile_id === profile.id).length,
  });

  const merged = [];
  const removed = new Set();
  for (const group of duplicateProfileGroups(active, countsOf)) {
    const [keeper, ...duplicates] = group;
    for (const duplicate of duplicates) {
      const moved = {};
      for (const { entity, key } of PROFILE_HISTORY) {
        const keeperKeys = new Set(
          history[entity]
            .filter((row) => row.profile_id === keeper.id)
            .map((row) => key(row)),
        );
        let count = 0;
        for (const row of history[entity].filter((item) => item.profile_id === duplicate.id)) {
          if (keeperKeys.has(key(row))) {
            await repo.remove(entity, row.id);
            continue;
          }
          await repo.update(entity, row.id, { profile_id: keeper.id });
          keeperKeys.add(key(row));
          count += 1;
        }
        moved[entity] = count;
      }
      await repo.remove("Profile", duplicate.id);
      removed.add(duplicate.id);
      merged.push({ kept_id: keeper.id, removed_id: duplicate.id, name: keeper.name, moved });
    }
  }

  const remaining = active.filter((row) => !removed.has(row.id));
  const lastUsedOf = (profile) => {
    const watched = history.PlaybackProgress
      .filter((row) => row.profile_id === profile.id)
      .map((row) => String(row.last_watched_at ?? ""))
      .sort();
    return watched.at(-1) || String(profile.updated_date ?? profile.created_date ?? "");
  };
  const { archive } = profilesOverLimit(remaining, maxProfiles, lastUsedOf);
  for (const profile of archive) {
    await repo.update("Profile", profile.id, { is_archived: true, archived_at: now });
  }

  return { merged, archived: archive.map((row) => ({ id: row.id, name: row.name })) };
}

/** Groups account rows by the user they belong to. */
export function groupByOwner(accounts, users) {
  const userById = new Map(users.map((row) => [row.id, row]));
  const groups = new Map();
  for (const account of accounts) {
    if ((account.status ?? "active") === "merged") continue;
    const owner = userById.get(account.owner_user_id);
    const key = String(owner?.email ?? account.owner_user_id ?? "").toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(account);
  }
  return groups;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    listAccounts: async () => db.Account.list("-created_date", 500),
    listUsers: async () => db.User.list("-created_date", 500),
    listBy: async (name, filter) => db[name].filter(filter, "-created_date", 500),
    update: async (name, id, patch) => db[name].update(id, patch),
    remove: async (name, id) => db[name].delete(id),
    async maxProfiles() {
      const rows = await db.SystemSetting.filter({ key: "profiles.max_per_account" }, "-created_date", 1);
      const value = Number(rows[0]?.value);
      return Number.isFinite(value) && value > 0 ? value : DEFAULT_PROFILE_LIMIT;
    },
    updateUser: async (id, patch) => db.User.update(id, patch),
    createAudit: async (entry) => db.AuditLog.create(entry),
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "subscribers", "edit");
    const body = await readBody(req);
    const dryRun = body?.dry_run === true;

    const repo = createRepository(base44);
    const [accounts, users] = await Promise.all([repo.listAccounts(), repo.listUsers()]);
    const [subscriptions, transactions, profiles] = await Promise.all([
      repo.listBy("Subscription", {}),
      repo.listBy("Transaction", {}),
      repo.listBy("Profile", {}),
    ]);

    const activity = (accountId) => ({
      subscriptions: subscriptions.filter((row) => row.account_id === accountId),
      transactions: transactions.filter((row) => row.account_id === accountId),
      profiles: profiles.filter((row) => row.account_id === accountId),
    });

    const merged = [];
    for (const group of groupByOwner(accounts, users).values()) {
      if (group.length < 2) continue;
      const keeper = pickKeeper(group, activity);
      for (const duplicate of group.filter((row) => row.id !== keeper.id)) {
        merged.push({ duplicate, keeper });
      }
    }

    if (!dryRun) {
      for (const { duplicate, keeper } of merged) {
        for (const name of MOVED_COLLECTIONS) {
          const rows = await repo.listBy(name, { account_id: duplicate.id });
          for (const row of rows) await repo.update(name, row.id, { account_id: keeper.id });
        }
        if (duplicate.owner_user_id === keeper.owner_user_id) {
          const owner = users.find((row) => row.id === duplicate.owner_user_id);
          if (owner && owner.account_id !== keeper.id) {
            await repo.updateUser(owner.id, { account_id: keeper.id });
          }
        }
        await repo.update("Account", duplicate.id, {
          status: "merged",
          merged_into: keeper.id,
        });
        // The moved profiles can collide by name, and together can exceed the
        // plan's profile limit: collapse and trim them on the kept account.
        const profiles = await consolidateProfiles(repo, {
          accountId: keeper.id,
          maxProfiles: await repo.maxProfiles(),
          now: new Date().toISOString(),
        });
        if (profiles.merged.length || profiles.archived.length) {
          await repo.createAudit({
            actor_user_id: user.id,
            actor_role: user.role,
            view_as_role: user.view_as_role_name ?? "",
            action: "profile.consolidate",
            entity_type: "Account",
            entity_id: keeper.id,
            before: { profiles_after_merge: profiles.merged.length + profiles.archived.length },
            after: { merged: profiles.merged, archived: profiles.archived },
            occurred_at: new Date().toISOString(),
          });
        }
        await repo.createAudit({
          actor_user_id: user.id,
          actor_role: user.role,
          view_as_role: user.view_as_role_name ?? "",
          action: "account.merged",
          entity_type: "Account",
          entity_id: duplicate.id,
          before: { status: duplicate.status ?? "active", owner_user_id: duplicate.owner_user_id },
          after: { status: "merged", merged_into: keeper.id, moved: MOVED_COLLECTIONS.join(",") },
          ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
          occurred_at: new Date().toISOString(),
        });
      }
    }

    return Response.json({
      ok: true,
      data: {
        dry_run: dryRun,
        merged_count: merged.length,
        merges: merged.map(({ duplicate, keeper }) => ({
          duplicate_id: duplicate.id,
          duplicate_owner: duplicate.owner_user_id,
          kept_id: keeper.id,
          kept_owner: keeper.owner_user_id,
        })),
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});