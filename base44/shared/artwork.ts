/**
 * Artwork — portable logic.
 *
 * Permission follows the owner: a movie's artwork needs titles.edit, a series'
 * (or a season's / episode's) needs series.edit, a collection's needs
 * collections.edit and a person's needs people.edit.
 */

import { validation, notFound } from "./authz.ts";
import { auditRow, moduleForType } from "./catalogue.ts";
import {
  ARTWORK_OWNER_TYPES,
  ARTWORK_TYPES,
  normalizeArtworkLanguage,
  validateArtworkDimensions,
} from "./artworkRules.ts";

const MAX_URL = 2000;

/** The owner record and the permission module that governs its artwork. */
export async function resolveArtworkOwner(repo, ownerType, ownerId) {
  const type = String(ownerType ?? "");
  const id = String(ownerId ?? "");
  if (!ARTWORK_OWNER_TYPES.includes(type)) throw validation("Choose what this artwork belongs to.");
  if (!id) throw validation("Choose the record this artwork belongs to.");

  if (type === "title") {
    const title = await repo.getTitle(id);
    if (!title || title.deleted_at) throw notFound("That title no longer exists.");
    return { owner: title, module: moduleForType(title.type) };
  }
  if (type === "season") {
    const season = await repo.getSeason(id);
    if (!season) throw notFound("That season no longer exists.");
    return { owner: season, module: "series" };
  }
  if (type === "episode") {
    const episode = await repo.getEpisode(id);
    if (!episode) throw notFound("That episode no longer exists.");
    return { owner: episode, module: "series" };
  }
  if (type === "collection") {
    const collection = await repo.getCollection(id);
    if (!collection) throw notFound("That collection no longer exists.");
    return { owner: collection, module: "collections" };
  }
  const person = await repo.getPerson(id);
  if (!person) throw notFound("That person no longer exists.");
  return { owner: person, module: "people" };
}

/** Everything an artwork slot needs: image pair, measured size, language. */
export function normalizeArtworkInput(input) {
  const artwork_type = String(input?.artwork_type ?? "");
  if (!ARTWORK_TYPES.includes(artwork_type)) throw validation("Choose an artwork type.");
  const size = validateArtworkDimensions({
    artwork_type,
    width: input?.width,
    height: input?.height,
  });
  const image_url = String(input?.image_url ?? "").trim();
  if (!image_url || image_url.length > MAX_URL) throw validation("Upload the image file first.");
  return {
    owner_type: String(input?.owner_type ?? ""),
    owner_id: String(input?.owner_id ?? ""),
    artwork_type,
    language_code: normalizeArtworkLanguage(input?.language_code),
    image_key: String(input?.image_key ?? "").trim().slice(0, 300),
    image_url,
    width: size.width,
    height: size.height,
  };
}

/** Makes one row primary inside its owner + type + language slot. */
async function promote(repo, row) {
  const siblings = await repo.listArtworkSlot({
    owner_type: row.owner_type,
    owner_id: row.owner_id,
    artwork_type: row.artwork_type,
    language_code: row.language_code,
  });
  for (const sibling of siblings) {
    const shouldBePrimary = sibling.id === row.id;
    if (sibling.is_primary === shouldBePrimary) continue;
    await repo.updateArtwork(sibling.id, { is_primary: shouldBePrimary });
  }
  return { ...row, is_primary: true };
}

export async function listArtwork(repo, guard, input) {
  const { owner, module } = await resolveArtworkOwner(repo, input?.owner_type, input?.owner_id);
  await guard(module, "view");
  const rows = await repo.listArtworks(input.owner_type, owner.id);
  return { items: rows, total: rows.length, page: 1, page_size: rows.length };
}

export async function createArtwork(repo, guard, user, input, req) {
  const { owner, module } = await resolveArtworkOwner(repo, input?.owner_type, input?.owner_id);
  await guard(module, "edit");
  const fields = normalizeArtworkInput({ ...input, owner_type: input?.owner_type, owner_id: owner.id });

  const slot = await repo.listArtworkSlot({
    owner_type: fields.owner_type,
    owner_id: owner.id,
    artwork_type: fields.artwork_type,
    language_code: fields.language_code,
  });
  const wantsPrimary = input?.is_primary === true || slot.length === 0;

  const saved = await repo.createArtwork({
    ...fields,
    owner_id: owner.id,
    is_primary: wantsPrimary,
  });
  const final = wantsPrimary ? await promote(repo, saved) : saved;

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.artwork.create",
      entity_type: "Artwork",
      entity_id: final.id,
      after: {
        owner_type: final.owner_type,
        owner_id: final.owner_id,
        artwork_type: final.artwork_type,
        width: final.width,
        height: final.height,
      },
    }),
  );
  return final;
}

export async function setPrimaryArtwork(repo, guard, user, input, req) {
  const artwork = await repo.getArtwork(String(input?.id ?? ""));
  if (!artwork) throw notFound("That artwork no longer exists.");
  const { owner, module } = await resolveArtworkOwner(repo, artwork.owner_type, artwork.owner_id);
  await guard(module, "edit");
  const saved = await promote(repo, { ...artwork, owner_id: owner.id });
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.artwork.primary",
      entity_type: "Artwork",
      entity_id: artwork.id,
      after: { artwork_type: artwork.artwork_type },
    }),
  );
  return saved;
}

export async function deleteArtwork(repo, guard, user, input, req) {
  const artwork = await repo.getArtwork(String(input?.id ?? ""));
  if (!artwork) throw notFound("That artwork no longer exists.");
  await resolveArtworkOwner(repo, artwork.owner_type, artwork.owner_id);
  const { module } = await resolveArtworkOwner(repo, artwork.owner_type, artwork.owner_id);
  await guard(module, "delete");

  await repo.deleteArtwork(artwork.id);

  if (artwork.is_primary) {
    const left = await repo.listArtworkSlot({
      owner_type: artwork.owner_type,
      owner_id: artwork.owner_id,
      artwork_type: artwork.artwork_type,
      language_code: artwork.language_code,
    });
    const next = left.filter((row) => row.id !== artwork.id)[0];
    if (next) await repo.updateArtwork(next.id, { is_primary: true });
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.artwork.delete",
      entity_type: "Artwork",
      entity_id: artwork.id,
      before: artwork,
    }),
  );
  return { id: artwork.id };
}

export default listArtwork;