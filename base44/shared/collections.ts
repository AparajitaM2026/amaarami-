/**
 * Collections — portable logic.
 *
 * A collection holds an ordered list of titles (CollectionItem.sort_order), so
 * a saved order always reloads the same way.
 */

import { validation, notFound } from "./authz.ts";
import {
  CONTENT_STATUSES,
  STATUS_TRANSITIONS,
  auditRow,
  normalizeName,
  normalizeSlug,
  optionalText,
  transitionFor,
} from "./catalogue.ts";

const COLLECTION_TYPES = Object.freeze(["collection", "franchise"]);
const MAX_ITEMS = 200;

async function namesById(repo, titleIds) {
  const ids = [...new Set((titleIds ?? []).filter(Boolean))];
  if (!ids.length) return { titles: new Map(), english: new Map() };
  const [titles, localizations] = await Promise.all([
    repo.listTitles({ id: { $in: ids } }, "-created_date", 500),
    repo.listLocalizationsByTitleIds(ids),
  ]);
  return {
    titles: new Map(titles.map((row) => [row.id, row])),
    english: new Map(
      localizations
        .filter((row) => row.language_code === "en")
        .map((row) => [row.title_id, row.name]),
    ),
  };
}

/** collection_upsert */
export async function upsertCollection(repo, guard, user, input, req) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getCollection(id) : null;
  if (id && !existing) throw notFound("That collection no longer exists.");
  await guard("collections", existing ? "edit" : "create");

  const name = normalizeName(input?.name, "The collection name", 120);
  const slug = normalizeSlug(input?.slug, name);
  const duplicate = await repo.findCollectionBySlug(slug);
  if (duplicate && duplicate.id !== existing?.id) {
    throw validation("Another collection already uses that slug.");
  }

  const type = COLLECTION_TYPES.includes(String(input?.collection_type))
    ? String(input.collection_type)
    : "collection";

  const fields = {
    name,
    slug,
    collection_type: type,
    description: optionalText(input?.description, 1000),
    status: existing?.status ?? "draft",
  };

  const saved = existing
    ? await repo.updateCollection(existing.id, fields)
    : await repo.createCollection(fields);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "collections.update" : "collections.create",
      entity_type: "Collection",
      entity_id: saved.id,
      before: existing ? { name: existing.name, slug: existing.slug } : null,
      after: { name: saved.name, slug: saved.slug, collection_type: saved.collection_type },
    }),
  );
  return saved;
}

/** collections_list */
export async function listCollections(repo, guard, input) {
  await guard("collections", "view");
  const search = String(input?.search ?? "").trim();
  const query = {};
  if (input?.status) query.status = String(input.status);
  if (input?.collection_type) query.collection_type = String(input.collection_type);
  if (search) query.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") };

  const rows = await repo.listCollections(query, 200);
  const items = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      item_count: (await repo.listCollectionItems(row.id)).length,
    })),
  );
  return { items, total: items.length, page: 1, page_size: items.length };
}

/** collection_get — the collection with its ordered titles. */
export async function getCollection(repo, guard, input) {
  const collection = await repo.getCollection(String(input?.id ?? ""));
  if (!collection) throw notFound("That collection no longer exists.");
  await guard("collections", "view");

  const items = await repo.listCollectionItems(collection.id);
  const ordered = [...items].sort((left, right) => Number(left.sort_order) - Number(right.sort_order));
  const { titles, english } = await namesById(repo, ordered.map((row) => row.title_id));

  return {
    ...collection,
    items: ordered.map((row) => {
      const title = titles.get(row.title_id);
      return {
        id: row.id,
        title_id: row.title_id,
        sort_order: row.sort_order,
        name: english.get(row.title_id) || title?.original_title || "",
        original_title: title?.original_title ?? "",
        type: title?.type ?? "",
        status: title?.status ?? "",
        release_year: title?.release_year ?? null,
      };
    }),
  };
}

/** collection_setItems — replaces the ordered list in one call. */
export async function setCollectionItems(repo, guard, user, input, req) {
  const collection = await repo.getCollection(String(input?.id ?? ""));
  if (!collection) throw notFound("That collection no longer exists.");
  await guard("collections", "edit");

  const ids = (Array.isArray(input?.title_ids) ? input.title_ids : [])
    .map((id) => String(id ?? "").trim())
    .filter(Boolean);
  const unique = [...new Set(ids)];
  if (unique.length > MAX_ITEMS) throw validation(`A collection holds at most ${MAX_ITEMS} titles.`);

  const titles = unique.length
    ? await repo.listTitles({ id: { $in: unique } }, "-created_date", MAX_ITEMS)
    : [];
  const known = new Set(titles.filter((row) => !row.deleted_at).map((row) => row.id));
  const missing = unique.filter((id) => !known.has(id));
  if (missing.length) throw validation("Some of those titles no longer exist.");

  await repo.deleteCollectionItems(collection.id);
  if (unique.length) {
    await repo.createCollectionItems(
      unique.map((title_id, index) => ({
        collection_id: collection.id,
        title_id,
        sort_order: index + 1,
      })),
    );
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "collections.items",
      entity_type: "Collection",
      entity_id: collection.id,
      after: { title_ids: unique },
    }),
  );

  const saved = await repo.listCollectionItems(collection.id);
  return {
    items: [...saved].sort((left, right) => Number(left.sort_order) - Number(right.sort_order)),
    total: saved.length,
    page: 1,
    page_size: saved.length,
  };
}

/** collection_changeStatus */
export async function changeCollectionStatus(repo, guard, user, input, req) {
  const collection = await repo.getCollection(String(input?.id ?? ""));
  if (!collection) throw notFound("That collection no longer exists.");
  const toStatus = String(input?.to_status ?? "");
  if (!CONTENT_STATUSES.includes(toStatus)) throw validation("Choose a valid status.");
  const spec = transitionFor(collection.status, toStatus);
  if (!spec) throw validation(`A collection that is ${collection.status} cannot move to ${toStatus}.`);
  await guard("collections", spec.action);

  const saved = await repo.updateCollection(collection.id, { status: toStatus });
  await repo.createAudit(
    auditRow(user, req, {
      action: "collections.status",
      entity_type: "Collection",
      entity_id: collection.id,
      before: { status: collection.status },
      after: { status: toStatus, comment: String(input?.comment ?? "").slice(0, 1000) },
    }),
  );
  return saved;
}

/** collection_delete */
export async function deleteCollection(repo, guard, user, input, req) {
  const collection = await repo.getCollection(String(input?.id ?? ""));
  if (!collection) throw notFound("That collection no longer exists.");
  await guard("collections", "delete");

  await repo.deleteCollectionItems(collection.id);
  await repo.deleteArtworksForOwners("collection", [collection.id]);
  await repo.deleteCollection(collection.id);

  await repo.createAudit(
    auditRow(user, req, {
      action: "collections.delete",
      entity_type: "Collection",
      entity_id: collection.id,
      before: collection,
    }),
  );
  return { id: collection.id };
}

export default listCollections;