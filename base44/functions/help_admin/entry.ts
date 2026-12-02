import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, nowIso } from "../../shared/billing.ts";
import {
  HELP_ARTICLE_STATUSES,
  articleView,
  createSupportRepository,
  slugify,
} from "../../shared/support.ts";

/**
 * help_admin — the help-centre editor: list every article (drafts included),
 * create or update one, publish or archive it, and manage categories.
 *
 * Contract: POST /api/v1/admin/help
 * Permission: help_articles.view (list) · help_articles.create/edit (writes)
 */

// ===== LOGIC (portable) =====
export function normalizeArticleInput(input, { categories, existing }) {
  const title = String(input?.title ?? "").trim();
  if (!title) throw validation("Give the article a title.");
  if (title.length > 160) throw validation("Titles are limited to 160 characters.");
  const categoryId = String(input?.category_id ?? "");
  if (!categories.some((row) => row.id === categoryId)) throw validation("Choose a category.");
  const slug = slugify(input?.slug || title);
  const status = HELP_ARTICLE_STATUSES.includes(String(input?.status))
    ? String(input.status)
    : "draft";
  return {
    title,
    slug,
    category_id: categoryId,
    summary: String(input?.summary ?? "").slice(0, 300),
    body: String(input?.body ?? ""),
    keywords: (Array.isArray(input?.keywords) ? input.keywords : [])
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 12),
    status,
    sort_order: Number(input?.sort_order ?? 0) || 0,
    ...(existing ? {} : { helpful_yes: 0, helpful_no: 0 }),
    ...(status === "published" ? { published_at: existing?.published_at || nowIso() } : {}),
  };
}

export function adminList(categories, articles) {
  return {
    categories: categories
      .map((row) => ({ id: row.id, name: row.name, slug: row.slug, description: row.description ?? "", icon: row.icon ?? "", sort_order: row.sort_order ?? 0, is_active: row.is_active !== false }))
      .sort((left, right) => left.sort_order - right.sort_order),
    items: articles.map(articleView),
    total: articles.length,
    page: 1,
    page_size: articles.length,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createSupportRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const action = String(body?.action ?? "list");
    const authz = createAuthzRepository(base44);
    const repo = createRepository(base44);

    if (action === "list") {
      await requirePermission(authz, user, "help_articles", "view");
      const [categories, articles] = await Promise.all([repo.listCategories(), repo.listArticles()]);
      return Response.json({ ok: true, data: adminList(categories, articles) });
    }

    const categories = await repo.listCategories();

    if (action === "upsert") {
      const existing = body?.id ? await repo.getArticle(String(body.id)) : null;
      if (!existing) await requirePermission(authz, user, "help_articles", "create");
      else await requirePermission(authz, user, "help_articles", "edit");
      const data = { ...normalizeArticleInput(body, { categories, existing }), updated_by: user?.id ?? "" };
      if (!existing) {
        const slugTaken = await repo.findArticleBySlug(data.slug);
        if (slugTaken) throw validation("That slug is already used by another article.");
      }
      const article = existing
        ? await repo.updateArticle(existing.id, data)
        : await repo.createArticle(data);
      await repo.createAudit(
        auditRow(user, {
          action: existing ? "help_article.updated" : "help_article.created",
          entity_type: "HelpArticle",
          entity_id: article.id,
          before: existing ? { title: existing.title, status: existing.status } : null,
          after: { title: article.title, status: article.status },
        }),
      );
      return Response.json({ ok: true, data: articleView(article) });
    }

    if (action === "status") {
      await requirePermission(authz, user, "help_articles", "edit");
      const article = await repo.getArticle(String(body?.id ?? ""));
      if (!article) throw notFound("That article no longer exists.");
      const status = String(body?.status ?? "");
      if (!HELP_ARTICLE_STATUSES.includes(status)) throw validation("Choose draft, published or archived.");
      const patch = {
        status,
        updated_by: user?.id ?? "",
        ...(status === "published" ? { published_at: article.published_at || nowIso() } : {}),
      };
      const updated = await repo.updateArticle(article.id, patch);
      await repo.createAudit(
        auditRow(user, {
          action: `help_article.${status}`,
          entity_type: "HelpArticle",
          entity_id: article.id,
          before: { status: article.status },
          after: { status },
        }),
      );
      return Response.json({ ok: true, data: articleView(updated) });
    }

    if (action === "category_upsert") {
      await requirePermission(authz, user, "help_articles", "edit");
      const name = String(body?.name ?? "").trim();
      if (!name) throw validation("Give the category a name.");
      const slug = slugify(body?.slug || name);
      const data = {
        name: name.slice(0, 80),
        slug,
        description: String(body?.description ?? "").slice(0, 300),
        icon: String(body?.icon ?? "").slice(0, 40),
        sort_order: Number(body?.sort_order ?? 0) || 0,
        is_active: body?.is_active !== false,
      };
      const existing = body?.id ? await repo.getCategory(String(body.id)) : null;
      const category = existing ? await repo.updateCategory(existing.id, data) : await repo.createCategory(data);
      return Response.json({ ok: true, data: category });
    }

    throw validation("Unknown action.");
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});