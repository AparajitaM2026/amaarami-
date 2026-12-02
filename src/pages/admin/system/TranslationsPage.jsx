import { useEffect, useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/use-toast";
import { LanguageCards } from "@/components/admin/translations/LanguageCards";
import { TranslationTable } from "@/components/admin/translations/TranslationTable";
import { GenerateDraftsPanel } from "@/components/admin/translations/GenerateDraftsPanel";
import { ImportDialog } from "@/components/admin/translations/ImportDialog";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useTranslationMutations, useTranslationRows, useTranslationStats } from "@/hooks/useTranslations";
import { ENGLISH_KEYS, englishSource } from "@/i18n/catalog";
import { LANGUAGES } from "@/i18n/languages";
import { brand } from "@/config/brand";
import { t } from "@/i18n";

const PAGE_SIZE = 25;

/**
 * Admin → System → Translations.
 *
 * One language at a time: its completeness, the full key list against the
 * English source, inline editing, bulk review, machine drafts and a validated
 * JSON import. English itself is the source (en.json) and is not editable here.
 */
export function TranslationsPage() {
  const { languages } = useLanguage();
  const offered = (languages?.length ? languages : LANGUAGES).filter((item) => item.code !== "en");
  const [language, setLanguage] = useState("");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [savingKey, setSavingKey] = useState("");
  const [importing, setImporting] = useState(false);
  const { toast } = useToast();

  const active = offered.find((item) => item.code === language) ?? offered[0] ?? null;

  useEffect(() => {
    if (offered.length && !offered.some((item) => item.code === language)) {
      setLanguage(offered[0].code);
    }
  }, [language, offered]);

  const rowsQuery = useTranslationRows(active?.code);
  const statsQuery = useTranslationStats();
  const { save, review, invalidate } = useTranslationMutations();
  const source = useMemo(() => englishSource(), []);

  const merged = useMemo(() => {
    const stored = new Map((rowsQuery.data?.items ?? []).map((row) => [row.key, row]));
    return ENGLISH_KEYS.map((key) => {
      const row = stored.get(key);
      const value = row?.value ?? "";
      return {
        key,
        source: source[key] ?? "",
        value,
        status: value.trim() ? (row?.status ?? "draft") : "missing",
        origin: row?.source ?? "",
      };
    });
  }, [rowsQuery.data, source]);

  const counts = useMemo(() => {
    const map = { all: merged.length, missing: 0, draft: 0, reviewed: 0 };
    for (const row of merged) map[row.status] = (map[row.status] ?? 0) + 1;
    return map;
  }, [merged]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return merged.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (!needle) return true;
      return (
        row.key.toLowerCase().includes(needle) ||
        row.value.toLowerCase().includes(needle) ||
        row.source.toLowerCase().includes(needle)
      );
    });
  }, [merged, search, status]);

  const missingEntries = useMemo(
    () => merged.filter((row) => row.status === "missing").map((row) => ({ key: row.key, source: row.source })),
    [merged],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [language, search, status]);

  const saveRow = async (payload) => {
    setSavingKey(payload.key);
    try {
      await save.mutateAsync({ language: active.code, ...payload });
    } finally {
      setSavingKey("");
    }
  };

  const markReviewed = async (keys) => {
    try {
      const result = await review.mutateAsync({ language: active.code, keys });
      toast({ title: t("adminI18n.toast.reviewed", { count: result?.reviewed ?? keys.length }) });
    } catch (error) {
      toast({ title: t("adminI18n.toast.review_failed"), description: error?.message });
    }
  };

  const exportJson = () => {
    const payload = {};
    for (const row of merged) if (row.value.trim()) payload[row.key] = row.value;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `translations-${active.code}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!active) {
    return (
      <ErrorState
        title={t("adminI18n.no_languages_title")}
        message={t("adminI18n.no_languages_body")}
      />
    );
  }

  if (rowsQuery.isError) {
    return (
      <ErrorState
        title={t("adminI18n.load_error_title")}
        message={rowsQuery.error?.message ?? t("adminI18n.load_error_body")}
        onRetry={() => rowsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("adminI18n.title")}
        subtitle={t("adminI18n.subtitle")}
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={exportJson}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t("adminI18n.export")}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setImporting(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t("adminI18n.import.action")}
            </Button>
          </div>
        }
      />

      {statsQuery.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <LanguageCards
          languages={offered}
          stats={statsQuery.data}
          selected={active.code}
          onSelect={setLanguage}
        />
      )}

      <GenerateDraftsPanel
        language={active.code}
        languageLabel={active.label}
        entries={missingEntries}
        brandName={brand.app_name}
        onDone={invalidate}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="translation-search" className="mb-1.5 block text-[12px] text-ink-muted">
            {t("adminI18n.search")}
          </label>
          <Input
            id="translation-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("adminI18n.search_placeholder")}
          />
        </div>
        <div className="sm:w-56">
          <label htmlFor="translation-status" className="mb-1.5 block text-[12px] text-ink-muted">
            {t("adminI18n.filter")}
          </label>
          <Select
            id="translation-status"
            value={status}
            onValueChange={setStatus}
            ariaLabel={t("adminI18n.filter")}
            options={[
              { value: "all", label: t("adminI18n.filter_all", { count: counts.all }) },
              { value: "missing", label: t("adminI18n.filter_missing", { count: counts.missing }) },
              { value: "draft", label: t("adminI18n.filter_draft", { count: counts.draft }) },
              { value: "reviewed", label: t("adminI18n.filter_reviewed", { count: counts.reviewed }) },
            ]}
          />
        </div>
      </div>

      <TranslationTable
        rows={pageRows}
        dir={active.dir}
        isLoading={rowsQuery.isPending}
        isError={false}
        error={null}
        onRetry={() => rowsQuery.refetch()}
        onSave={saveRow}
        onReview={markReviewed}
        savingKey={savingKey}
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] text-ink-muted">
          {t("adminI18n.paging", { page: currentPage, pages: pageCount, total: filtered.length })}
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            {t("common.previous")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={currentPage >= pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            {t("common.next")}
          </Button>
        </div>
      </div>

      <ImportDialog
        open={importing}
        onOpenChange={setImporting}
        language={active.code}
        sources={source}
        onApplied={() => {
          invalidate();
          toast({ title: t("adminI18n.toast.imported") });
        }}
      />
    </div>
  );
}

export default TranslationsPage;