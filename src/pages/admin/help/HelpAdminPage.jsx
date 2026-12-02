import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { useToast } from "@/components/ui/use-toast";
import { ArticleEditorDrawer } from "@/components/admin/help/ArticleEditorDrawer";
import { CategoryEditorModal } from "@/components/admin/help/CategoryEditorModal";
import { useHelpAdmin, useHelpAdminMutations } from "@/hooks/useHelp";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const ARTICLE_STATUS = { draft: "neutral", published: "success", archived: "danger" };
const EMPTY_ARTICLE = { id: "", title: "", slug: "", category_id: "", summary: "", body: "", keywords: [], status: "draft", sort_order: 0 };
const EMPTY_CATEGORY = { id: "", name: "", description: "", icon: "LifeBuoy", sort_order: 0, is_active: true };

/** /admin/content/help — categories, articles, status and helpful counts. */
export function HelpAdminPage() {
  const { toast } = useToast();
  const query = useHelpAdmin();
  const { upsert, setStatus, category } = useHelpAdminMutations();
  const [article, setArticle] = useState({ open: false, value: EMPTY_ARTICLE });
  const [categoryDraft, setCategoryDraft] = useState({ open: false, value: EMPTY_CATEGORY });

  const categories = query.data?.categories ?? [];
  const articles = query.data?.items ?? [];
  const categoryName = (id) => categories.find((row) => row.id === id)?.name ?? "—";

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("adminHelp.title")}
        subtitle={t("adminHelp.subtitle")}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCategoryDraft({ open: true, value: EMPTY_CATEGORY })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("adminHelp.new_category")}
            </Button>
            <Button
              size="sm"
              onClick={() =>
                setArticle({
                  open: true,
                  value: { ...EMPTY_ARTICLE, category_id: categories[0]?.id ?? "" },
                })
              }
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("adminHelp.new_article")}
            </Button>
          </div>
        }
      />

      <section className="rounded-card border border-line bg-surface p-4">
        <h2 className="font-display text-[16px] font-semibold text-ink">{t("adminHelp.categories")}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2 rounded-field border border-line px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ink">{row.name}</p>
                <p className="text-[12px] text-ink-subtle">
                  {t("adminHelp.article_count", {
                    count: articles.filter((item) => item.category_id === row.id).length,
                  })}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setCategoryDraft({ open: true, value: row })}>
                {t("common.edit")}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={articles}
        emptyTitle={t("adminHelp.empty")}
        columns={[
          { key: "title", header: t("adminHelp.article_title"), render: (row) => row.title },
          {
            key: "category",
            header: t("adminHelp.category"),
            render: (row) => <span className="text-ink-muted">{categoryName(row.category_id)}</span>,
          },
          {
            key: "status",
            header: t("adminHelp.status_label"),
            render: (row) => (
              <Badge variant={ARTICLE_STATUS[row.status] ?? "neutral"}>
                {t(`adminHelp.status.${row.status}`)}
              </Badge>
            ),
          },
          {
            key: "helpful",
            header: t("adminHelp.helpful_label"),
            render: (row) => (
              <span className="text-ink-muted">{`${row.helpful_yes ?? 0} / ${row.helpful_no ?? 0}`}</span>
            ),
          },
          {
            key: "updated",
            header: t("adminSupport.col.updated"),
            render: (row) =>
              row.published_at
                ? formatLocal(row.published_at, { dateStyle: "medium", timeStyle: null })
                : "—",
          },
          {
            key: "actions",
            header: "",
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setArticle({ open: true, value: row })}>
                  {t("common.edit")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const next = row.status === "published" ? "archived" : "published";
                    await setStatus.mutateAsync({ id: row.id, status: next });
                    toast({ title: t("adminHelp.saved") });
                  }}
                >
                  {row.status === "published" ? t("adminHelp.archive") : t("adminHelp.publish")}
                </Button>
              </div>
            ),
          },
        ]}
      />

      {article.open ? (
        <ArticleEditorDrawer
          open={article.open}
          value={article.value}
          categories={categories}
          busy={upsert.isPending}
          onOpenChange={(open) => setArticle((current) => ({ ...current, open }))}
          onSave={async (draft) => {
            await upsert.mutateAsync(draft);
            toast({ title: t("adminHelp.saved") });
          }}
        />
      ) : null}

      {categoryDraft.open ? (
        <CategoryEditorModal
          open={categoryDraft.open}
          value={categoryDraft.value}
          busy={category.isPending}
          onOpenChange={(open) => setCategoryDraft((current) => ({ ...current, open }))}
          onSave={async (draft) => {
            await category.mutateAsync(draft);
            toast({ title: t("adminHelp.saved") });
          }}
        />
      ) : null}
    </div>
  );
}

export default HelpAdminPage;