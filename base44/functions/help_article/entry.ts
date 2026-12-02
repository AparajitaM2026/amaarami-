import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { articleView, createSupportRepository, isPublished, slugify } from "../../shared/support.ts";

/**
 * help_article — one published article, its category and its related articles.
 * A draft is not found here: only the admin list sees drafts.
 *
 * Contract: GET /api/v1/help/articles/{slug}
 * Permission: public
 */

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const slug = slugify(String(body?.slug ?? req.headers.get("x-slug") ?? ""));
    const repo = createSupportRepository(base44);
    const article = slug ? await repo.findArticleBySlug(slug) : null;
    if (!article || !isPublished(article)) throw notFound("That article is not available.");
    const [categories, siblings] = await Promise.all([
      repo.listCategories(),
      repo.listArticlesByCategory(article.category_id),
    ]);
    const category = categories.find((row) => row.id === article.category_id) ?? null;
    return Response.json({
      ok: true,
      data: {
        article: articleView(article),
        category: category
          ? { id: category.id, name: category.name, slug: category.slug }
          : null,
        related: siblings
          .filter((row) => isPublished(row) && row.id !== article.id)
          .slice(0, 4)
          .map(articleView),
      },
    });
  } catch (error) {
    return failureResponse(error);
  }
});