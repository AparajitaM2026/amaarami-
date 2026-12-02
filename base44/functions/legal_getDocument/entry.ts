import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  failureResponse,
  createAccountsRepository,
  pickPublishedDocument,
  notFound,
  LEGAL_DOC_TYPES,
} from "../../shared/accounts.ts";
import { resolveMarketForCountry, defaultMarketOf } from "../../shared/markets.ts";

/**
 * legal_getDocument — the latest published version of one legal document.
 * Public: no sign-in, because the legal pages must open for a visitor.
 *
 * The caller passes the visitor's country; it resolves to a market. When that
 * market has no document yet, the default market's text is served.
 *
 * Contract: GET /api/v1/legal/{doc_type}?market=NG&language_code=en → LegalDocument
 * Permission: public
 */

// ===== LOGIC (portable) =====
export async function getLegalDocument(repo, input) {
  const docType = String(input?.doc_type ?? "");
  if (!LEGAL_DOC_TYPES.includes(docType)) throw notFound("That document does not exist.");
  const language = String(input?.language_code ?? "en").slice(0, 8) || "en";

  const marketRows = await repo.listMarkets();
  const market = resolveMarketForCountry(input?.market, marketRows);
  let rows = market ? await repo.listLegal({ doc_type: docType, market: market.code }) : [];

  const fallback = defaultMarketOf(marketRows);
  if (!rows.length && fallback && fallback.code !== market?.code) {
    rows = await repo.listLegal({ doc_type: docType, market: fallback.code });
  }

  const published = pickPublishedDocument(rows, language);
  if (published) return { ...published, is_draft: false };

  // Nothing published yet: serve the newest draft so the page can still show
  // the text with its draft banner.
  const newest = [...rows].sort(
    (left, right) => Date.parse(right.created_date ?? 0) - Date.parse(left.created_date ?? 0),
  )[0];
  if (!newest) throw notFound("That document has not been published yet.");
  return { ...newest, is_draft: true };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const repo = createRepository(base44);
    let input = {};
    if (req.method === "GET") {
      const url = new URL(req.url);
      input = {
        doc_type: url.searchParams.get("doc_type") ?? "",
        market: url.searchParams.get("market") ?? "",
        language_code: url.searchParams.get("language_code") ?? "en",
      };
    } else {
      input = await req.json().catch(() => ({}));
    }
    const data = await getLegalDocument(repo, input);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});