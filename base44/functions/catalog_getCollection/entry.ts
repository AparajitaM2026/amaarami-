import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import {
  cardsForTitles,
  loadTitleContext,
  resolveProfileContext,
} from "../../shared/discoveryView.ts";

/**
 * catalog_getCollection — a published collection and the titles in it this
 * viewer may actually watch. Used by a Short's "Explore" call to action.
 *
 * Contract: GET /api/v1/catalog/collection?slug=
 * Permission: public
 */

// ===== LOGIC (portable) =====
export async function loadCollection(repo, user, input) {
  const slug = String(input?.slug ?? "").trim();
  const collectionId = String(input?.collection_id ?? "").trim();
  const collections = await repo.listCollections();
  const collection = collections.find(
    (row) =>
      row.status === "published" &&
      (collectionId ? row.id === collectionId : Boolean(slug) && row.slug === slug),
  );
  if (!collection) throw notFound("NOT_FOUND");

  const account = await resolveProfileContext(repo, user, input);
  const context = await loadTitleContext(repo, {
    country: account.country,
    plan_tier: account.plan_tier,
    profile: account.profile,
    language: account.language,
  });

  const items = await repo.listCollectionItems();
  const ids = items
    .filter((row) => row.collection_id === collection.id)
    .sort((left, right) => Number(left.sort_order ?? 0) - Number(right.sort_order ?? 0))
    .map((row) => row.title_id)
    .filter((id) => context.visibleIds.has(id));

  return {
    collection: {
      id: collection.id,
      name: collection.name,
      slug: collection.slug,
      description: collection.description ?? "",
    },
    items: cardsForTitles(context, ids),
  };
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
    const body = await readBody(req);
    const data = await loadCollection(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});