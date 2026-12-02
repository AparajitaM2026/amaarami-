import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { articleView, createSupportRepository, searchArticles } from "../../shared/support.ts";

/**
 * help_search — matches a query against the published articles' title, summary,
 * keywords and body. Used by the search box at 300 ms and by the "these might
 * help" block on the contact form.
 *
 * Contract: GET /api/v1/help/search?q=
 * Permission: public
 */

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const query = String(body?.query ?? body?.q ?? "").slice(0, 200);
    const limit = Math.min(20, Math.max(1, Number(body?.limit ?? 20) || 20));
    const categorySlug = String(body?.category ?? "").slice(0, 60);
    const repo = createSupportRepository(base44);
    const [articles, categories] = await Promise.all([repo.listArticles(), repo.listCategories()]);
    const category = categorySlug ? categories.find((row) => row.slug === categorySlug) : null;
    if (categorySlug && !category) throw notFound("That help category does not exist.");
    const scoped = category ? articles.filter((row) => row.category_id === category.id) : articles;
    const results = searchArticles(scoped, query, limit).map(articleView);
    return Response.json({ ok: true, data: listResult(results) });
  } catch (error) {
    return failureResponse(error);
  }
});