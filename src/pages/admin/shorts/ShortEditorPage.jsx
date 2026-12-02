import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Textarea } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { useToast } from "@/components/ui/use-toast";
import { ShortAnalyticsPanel } from "@/components/admin/shorts/ShortAnalyticsPanel";
import { ShortEditorForm } from "@/components/admin/shorts/ShortEditorForm";
import { ShortPreview } from "@/components/admin/shorts/ShortPreview";
import { statusVariant } from "@/components/admin/shorts/shortMeta";
import { useShortAction, useShortDetail, useShortsOptions } from "@/hooks/useShortsAdmin";
import { shortsAdminService } from "@/services/shortsAdminService";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const TABS = [
  { id: "details", labelKey: "admin.shorts.tab_details" },
  { id: "review", labelKey: "admin.shorts.tab_review" },
  { id: "analytics", labelKey: "admin.shorts.tab_analytics" },
];

const toLocalInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : "");

export function ShortEditorPage({ shortId = "" }) {
  const navigate = useNavigate();
  const isNew = !shortId || shortId === "new";
  const { toast } = useToast();
  const options = useShortsOptions();
  const detail = useShortDetail(isNew ? "" : shortId);
  const action = useShortAction();
  const [form, setForm] = useState({});
  const [tab, setTab] = useState("details");
  const [reason, setReason] = useState("");

  useEffect(() => {
    const short = detail.data?.short;
    if (!short) return;
    setForm({
      ...short,
      short_type: short.short_type ?? "clip",
      publish_local: toLocalInput(short.publish_at),
      cta_target_name: detail.data?.cta_target_name ?? "",
    });
  }, [detail.data]);

  const status = detail.data?.short?.status ?? (isNew ? "draft" : "");
  const canManage = options.data?.can_manage === true;
  const canPublish = options.data?.can_publish === true;

  const save = action;
  const saveDraft = async () => {
    try {
      const saved = await shortsAdminService.save({
        ...form,
        short_id: isNew ? undefined : shortId,
        publish_at: fromLocalInput(form.publish_local),
      });
      toast({ title: t("admin.shorts.saved") });
      if (isNew && saved?.short?.id) {
        navigate({ to: "/admin/content/shorts/$shortId", params: { shortId: saved.short.id } });
      } else {
        detail.refetch();
      }
    } catch (error) {
      toast({ title: String(error?.message ?? "The clip could not be saved."), variant: "destructive" });
    }
  };

  const run = (name, payload) =>
    save.mutate(
      { action: name, payload },
      {
        onSuccess: () => {
          toast({ title: t(`admin.shorts.${name === "approve" ? "saved" : `${name}ed_toast`}`) });
          detail.refetch();
        },
        onError: (error) => toast({ title: String(error?.message ?? "Failed."), variant: "destructive" }),
      },
    );

  const history = useMemo(() => detail.data?.history ?? [], [detail.data]);
  const subtitles = detail.data?.subtitles ?? [];

  if (!isNew && detail.isLoading) return <Skeleton className="h-72 w-full rounded-card" />;
  if (!isNew && detail.isError) return <ErrorState onRetry={() => detail.refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={isNew ? t("admin.shorts.editor_new") : form.title || t("admin.shorts.editor_title")}
        subtitle={
          (form.short_type ?? "clip") === "original"
            ? form.series_name || t("admin.shorts.type_original")
            : detail.data?.linked_title?.original_title ?? ""
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {status ? (
              <Badge variant={statusVariant(status)}>{t(`admin.shorts.status_${status}`)}</Badge>
            ) : null}
            {canManage ? (
              <Button size="sm" variant="secondary" loading={save.isPending} onClick={saveDraft}>
                {t("admin.shorts.save")}
              </Button>
            ) : null}
            {canManage && status === "draft" && !isNew ? (
              <Button size="sm" loading={save.isPending} onClick={() => run("submit", [shortId, ""])}>
                {t("admin.shorts.submit")}
              </Button>
            ) : null}
            {canPublish && status === "in_review" ? (
              <>
                <Button size="sm" loading={save.isPending} onClick={() => run("approve", [shortId])}>
                  {t("admin.shorts.approve")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={save.isPending}
                  onClick={() => run("reject", [shortId, reason || t("admin.shorts.reject_reason")])}
                >
                  {t("admin.shorts.reject")}
                </Button>
              </>
            ) : null}
            {canPublish && ["in_review", "published", "archived"].includes(status) ? (
              <Button size="sm" loading={save.isPending} onClick={() => run("publish", [shortId])}>
                {t("admin.shorts.publish")}
              </Button>
            ) : null}
            {canManage && status !== "archived" && !isNew ? (
              <Button
                size="sm"
                variant="danger"
                loading={save.isPending}
                onClick={() => run("archive", [shortId])}
              >
                {t("admin.shorts.archive")}
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex gap-1 border-b border-line">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "px-3 py-2 text-[13px] font-medium transition-colors",
              tab === item.id
                ? "border-b-2 border-brand text-ink"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      {tab === "details" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <ShortEditorForm
            form={form}
            setForm={setForm}
            options={options.data}
            disabled={!canManage}
            onError={(message) => toast({ title: message, variant: "destructive" })}
            onOptionsRefresh={() => options.refetch()}
            onAddSubtitle={(input) =>
              shortsAdminService.addSubtitle({ ...input, short_id: shortId }).then(() => detail.refetch())
            }
          />
          <div className="space-y-4">
            <ShortPreview short={form} poster={form.poster_image} />
            <div className="rounded-card border border-line bg-surface p-3">
              <p className="text-[12px] font-medium text-ink-muted">
                {t("admin.shorts.subtitles")}
              </p>
              {subtitles.length ? (
                <ul className="mt-2 space-y-1 text-[12px] text-ink">
                  {subtitles.map((row) => (
                    <li key={row.id} className="keep-ltr">
                      {row.language_code.toUpperCase()}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[12px] text-ink-subtle">—</p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "review" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-line bg-surface p-4">
            <p className="text-[12px] font-medium text-ink-muted">{t("admin.shorts.history")}</p>
            {history.length ? (
              <ol className="mt-3 space-y-2">
                {history.map((row) => (
                  <li key={row.id} className="text-[12px] text-ink">
                    <span className="font-medium">
                      {row.from_status || "—"} → {row.to_status}
                    </span>
                    <span className="ms-2 keep-ltr text-ink-subtle">
                      {new Date(row.created_date).toLocaleString("en-GB")}
                    </span>
                    {row.comment ? (
                      <span className="block text-ink-muted">{row.comment}</span>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-[12px] text-ink-subtle">—</p>
            )}
          </div>
          <div className="rounded-card border border-line bg-surface p-4">
            <p className="text-[12px] font-medium text-ink-muted">
              {t("admin.shorts.reject_reason")}
            </p>
            <Textarea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-2"
            />
            {form.rejection_reason ? (
              <p className="mt-2 text-[12px] text-warning">{form.rejection_reason}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "analytics" ? <ShortAnalyticsPanel shortId={shortId} /> : null}
    </div>
  );
}

export default ShortEditorPage;