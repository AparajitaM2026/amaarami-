import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { articleView, createSupportRepository, isPublished, popularArticles } from "../../shared/support.ts";

/**
 * help_home — the public help centre landing data: categories and the six most
 * helpful published articles.
 *
 * Contract: GET /api/v1/help
 * Permission: public
 */

// ===== LOGIC (portable) =====
export function helpHome(categories, articles) {
  const published = articles.filter(isPublished);
  return {
    categories: categories
      .filter((category) => category.is_active !== false)
      .map((category) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description ?? "",
        icon: category.icon ?? "",
        sort_order: category.sort_order ?? 0,
        article_count: published.filter((article) => article.category_id === category.id).length,
      }))
      .sort((left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0)),
    popular: popularArticles(published, 6).map(articleView),
    total_articles: published.length,
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    await readBody(req);
    const repo = createSupportRepository(base44);
    const [categories, articles] = await Promise.all([repo.listCategories(), repo.listArticles()]);
    return Response.json({ ok: true, data: helpHome(categories, articles) });
  } catch (error) {
    return failureResponse(error);
  }
});