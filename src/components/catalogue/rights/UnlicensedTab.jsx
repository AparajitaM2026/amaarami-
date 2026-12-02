import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ContentStatusPill } from "@/components/catalogue/ContentStatusPill";
import { useUnlicensedPublished } from "@/hooks/useRights";
import { rightsService } from "@/services/rightsService";
import { useToast } from "@/components/ui/use-toast";
import { t } from "@/i18n";

/** Published titles with no licence window active anywhere. */
export function UnlicensedTab() {
  const query = useUnlicensedPublished();
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const runCheck = async () => {
    setBusy(true);
    try {
      const result = await rightsService.runExpiryCheck();
      toast({
        title: t("catalogue.rights.run_done", {
          messages: result?.messages_created ?? result?.messages ?? 0,
          titles: result?.unlicensed_titles ?? result?.unlicensed ?? 0,
        }),
      });
      await query.refetch();
    } catch (error) {
      toast({
        variant: "destructive",
        title: t(`errors.${error?.code || "unknown"}`),
        description: error?.message || t("errors.generic"),
      });
    } finally {
      setBusy(false);
    }
  };

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl text-[12px] text-ink-subtle">{t("catalogue.rights.unlicensed_help")}</p>
        <Button size="sm" variant="secondary" loading={busy} onClick={runCheck}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {t("catalogue.rights.run_check")}
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("catalogue.rights.unlicensed_none")} />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-2 py-2.5 text-[13px]">
              <Link
                to={row.type === "series" ? "/admin/content/series/$titleId" : "/admin/content/titles/$titleId"}
                params={{ titleId: row.id }}
                className="min-w-0 flex-1 truncate text-ink hover:text-brand"
              >
                {row.name || row.original_title}
              </Link>
              <ContentStatusPill status={row.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default UnlicensedTab;