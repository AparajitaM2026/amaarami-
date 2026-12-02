import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { decorateRows } from "../../shared/homepageAdmin.ts";
import { listResult } from "../../shared/list.ts";

/**
 * homepageRows_list — every configured home row, in display order, with the
 * genre or collection name and its curated items.
 *
 * Contract: GET /api/v1/admin/homepage/rows
 * Permission: homepage_rows.view
 */

// ===== LOGIC (portable) =====
export async function listHomepageRows(repo, guard) {
  await guard("homepage_rows", "view");

  const [rows, rowItems, genres, collections] = await Promise.all([
    repo.listRows(),
    repo.listRowItems(),
    repo.listGenres(),
    repo.listCollections(),
  ]);

  const ordered = [...rows].sort((left, right) => Number(left.sort_order) - Number(right.sort_order));
  return listResult(decorateRows(ordered, { genres, collections, rowItems }), 1, ordered.length);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createDiscoveryRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const data = await listHomepageRows(
      createRepository(base44),
      createPermissionGuard(base44, user),
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});