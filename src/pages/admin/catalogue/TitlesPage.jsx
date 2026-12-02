import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { AvailabilityLabel } from "@/components/catalogue/AvailabilityLabel";
import { TitleFilters } from "@/components/catalogue/titles/TitleFilters";
import { TitleBulkActions } from "@/components/catalogue/titles/TitleBulkActions";
import { NewTitleModal } from "@/components/catalogue/titles/NewTitleModal";
import { SampleDataActions } from "@/components/catalogue/samples/SampleDataActions";
import { useTitles } from "@/hooks/useCatalogueTitles";
import { useAccess } from "@/hooks/useAccess";
import { TITLE_MODULE, TITLE_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

const PAGE_SIZE = 20;

const EMPTY_FILTERS = {
  search: "",
  status: "",
  genre_id: "",
  language: "",
  year: "",
  available_in_country: "",
};

/** One title type's table. Used for both movies and series. */
export function TitlesPage({ type }) {
  const access = useAccess();
  const navigate = useNavigate();
  const module = TITLE_MODULE[type];
  const isSeries = type === TITLE_TYPE[1];
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [newOpen, setNewOpen] = useState(false);

  const active = { ...filters, year: filters.year ? Number(filters.year) || undefined : undefined };
  const query = useTitles({ type, ...active, page, page_size: PAGE_SIZE });
  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const lastPage = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  const editorPath = isSeries ? "/admin/content/series/$titleId" : "/admin/content/titles/$titleId";

  const columns = [
    {
      key: "name",
      header: t("catalogue.title.name"),
      render: (row) => (
        <Link
          to={editorPath}
          params={{ titleId: row.id }}
          className="block min-w-0 text-sm text-ink hover:text-brand"
        >
          <span className="block truncate font-medium">{row.name || row.original_title}</span>
          <span className="block text-[12px] text-ink-subtle">{row.original_title}</span>
        </Link>
      ),
    },
    {
      key: "release_year",
      header: t("catalogue.title.year"),
      render: (row) => <span className="tabular-nums text-[13px] text-ink-muted">{row.release_year || "—"}</span>,
    },
    {
      key: "status",
      header: t("catalogue.title.status"),
      render: (row) => <ContentStatusPill status={row.status} />,
    },
    {
      key: "primary_genre",
      header: t("catalogue.title.genre"),
      render: (row) => (
        <span className="text-[13px] text-ink-muted">{row.primary_genre || "—"}</span>
      ),
    },
    {
      key: "maturity_code",
      header: t("catalogue.title.maturity"),
      render: (row) =>
        row.maturity_code ? (
          <span className="rounded border border-line px-1.5 py-0.5 text-[12px] text-ink-muted">
            {row.maturity_code}
          </span>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: "availability",
      header: t("catalogue.title.availability"),
      render: (row) => <AvailabilityLabel mode={row.territory_mode} territories={row.territories} />,
    },
    ...(isSeries
      ? [
          {
            key: "episode_count",
            header: t("catalogue.title.episodes"),
            render: (row) => (
              <span className="tabular-nums text-[13px] text-ink-muted">
                {row.season_count ?? 0} / {row.episode_count ?? 0}
              </span>
            ),
          },
        ]
      : []),
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ to: editorPath, params: { titleId: row.id } })}
        >
          {t("catalogue.action.open")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t(isSeries ? "admin.nav.series" : "admin.nav.titles")}
        subtitle={t(isSeries ? "catalogue.titles.series_subtitle" : "catalogue.titles.movies_subtitle")}
        actions={
          <Button
            disabled={!access.can(module, "create")}
            onClick={() => setNewOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t(isSeries ? "catalogue.titles.new_series" : "catalogue.titles.new_movie")}
          </Button>
        }
      />

      <div className="mt-6 space-y-4">
        <SampleDataActions />
        <TitleFilters
          filters={filters}
          onChange={(next) => {
            setFilters(next);
            setPage(1);
          }}
        />
        <TitleBulkActions selectedIds={selected} onDone={() => setSelected([])} />

        <QueryState
          query={query}
          isEmpty={() => rows.length === 0}
          empty={{
            title: t("catalogue.titles.empty_title"),
            message: t("catalogue.titles.empty_message"),
          }}
        >
          {() => (
            <>
              <DataTable
                columns={columns}
                rows={rows}
                selectable
                selectedIds={selected}
                onSelectionChange={setSelected}
              />
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-[12px] text-ink-subtle">
                  {t("catalogue.titles.count", { count: total })}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(current - 1, 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    {t("common.previous")}
                  </Button>
                  <span className="text-[12px] text-ink-muted tabular-nums">
                    {page} / {lastPage}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={page >= lastPage}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {t("common.next")}
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </QueryState>
      </div>

      <NewTitleModal
        open={newOpen}
        onOpenChange={setNewOpen}
        type={type}
        onCreated={(title) => navigate({ to: editorPath, params: { titleId: title.id } })}
      />
    </div>
  );
}

export default TitlesPage;