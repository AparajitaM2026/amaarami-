import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createCatalogueRepository, TAG_TYPES } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * tags_list — tags, optionally one type.
 *
 * Contract: GET /api/v1/admin/tags?tag_type= → ListResult<Tag>
 * Permission: genres_tags.view
 */

// ===== LOGIC (portable) =====
export async function listTags(repo, guard, input) {
  await guard("genres_tags", "view");
  const tagType = String(input?.tag_type ?? "");
  const query = TAG_TYPES.includes(tagType) ? { tag_type: tagType } : {};
  return listResult(await repo.listTags(query));
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const url = new URL(req.url);
    const data = await listTags(
      createRepository(base44),
      createPermissionGuard(base44, user),
      { tag_type: url.searchParams.get("tag_type") ?? "" },
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});