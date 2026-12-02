import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { createSupportRepository, isPublished } from "../../shared/support.ts";

/**
 * help_vote — "was this helpful?". Counts only; the one-vote-per-browser rule
 * is kept in the browser, so a visitor can vote without an account.
 *
 * Contract: POST /api/v1/help/articles/{slug}/vote
 * Permission: public
 */

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const slug = String(body?.slug ?? "");
    const vote = String(body?.vote ?? "");
    if (!["yes", "no"].includes(vote)) throw validation("Choose yes or no.");
    const repo = createSupportRepository(base44);
    const article = slug ? await repo.findArticleBySlug(slug) : null;
    if (!article || !isPublished(article)) throw notFound("That article is not available.");
    const patch =
      vote === "yes"
        ? { helpful_yes: Number(article.helpful_yes ?? 0) + 1 }
        : { helpful_no: Number(article.helpful_no ?? 0) + 1 };
    const updated = await repo.updateArticle(article.id, patch);
    return Response.json({
      ok: true,
      data: { helpful_yes: updated.helpful_yes ?? 0, helpful_no: updated.helpful_no ?? 0 },
    });
  } catch (error) {
    return failureResponse(error);
  }
});