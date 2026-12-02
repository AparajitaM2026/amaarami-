import { useMemo, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { useTitles } from "@/hooks/useCatalogueTitles";
import { t } from "@/i18n";

const STATUSES = ["new", "under_review", "planned", "added", "declined"];

/** One request: status, admin note, the title it became, or a merge target. */
export function RequestEditDrawer({ open, onOpenChange, value, requests = [], busy, onSave, onMerge }) {
  const [draft, setDraft] = useState({ status: value?.status ?? "new", admin_note: value?.admin_note ?? "", linked_title_id: value?.linked_title_id ?? "" });
  const [mergeId, setMergeId] = useState("");
  const [titleQuery, setTitleQuery] = useState("");
  const [error, setError] = useState("");
  const titles = useTitles({ page_size: 100 });
  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));

  const options = useMemo(() => {
    const rows = titles.data?.items ?? [];
    const needle = titleQuery.trim().toLowerCase();
    return rows
      .filter((row) => !needle || String(row.original_title ?? row.name ?? "").toLowerCase().includes(needle))
      .slice(0, 20)
      .map((row) => ({
        value: row.id,
        label: `${row.original_title ?? row.name} (${row.status ?? "—"})`,
      }));
  }, [titles.data, titleQuery]);

  const mergeOptions = requests
    .filter((row) => row.id !== value?.id)
    .slice(0, 100)
    .map((row) => ({ value: row.id, label: `${row.requested_title} · ${row.vote_count} ${t("adminRequests.votes")}` }));

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={value?.requested_title ?? ""}
      description={t("adminRequests.edit_hint")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            className="flex-1"
            loading={busy}
            onClick={async () => {
              setError("");
              try {
                await onSave({ id: value.id, ...draft });
                onOpenChange(false);
              } catch (saveError) {
                setError(saveError?.message ?? "");
              }
            }}
          >
            {t("common.save")}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Select
          value={draft.status}
          onValueChange={(next) => set({ status: next })}
          options={STATUSES.map((status) => ({ value: status, label: t(`adminRequests.status.${status}`) }))}
        />
        <Textarea
          rows={3}
          maxLength={600}
          value={draft.admin_note}
          placeholder={t("adminRequests.note")}
          onChange={(event) => set({ admin_note: event.target.value })}
        />

        <div className="space-y-1">
          <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            {t("adminRequests.link_title")}
          </span>
          <Input
            value={titleQuery}
            placeholder={t("adminRequests.search_titles")}
            onChange={(event) => setTitleQuery(event.target.value)}
          />
          <Select
            value={draft.linked_title_id}
            onValueChange={(next) => set({ linked_title_id: next })}
            options={[{ value: "", label: t("adminRequests.no_title") }, ...options]}
            disabled={titles.isPending}
          />
          <p className="text-[12px] text-ink-subtle">{t("adminRequests.added_hint")}</p>
        </div>

        <div className="space-y-1 border-t border-line pt-3">
          <span className="text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            {t("adminRequests.merge")}
          </span>
          <Select
            value={mergeId}
            onValueChange={setMergeId}
            options={[{ value: "", label: t("adminRequests.pick_target") }, ...mergeOptions]}
          />
          <Button
            size="sm"
            variant="danger"
            className="mt-2"
            disabled={!mergeId || busy}
            onClick={async () => {
              setError("");
              try {
                await onMerge(mergeId);
                onOpenChange(false);
              } catch (mergeError) {
                setError(mergeError?.message ?? "");
              }
            }}
          >
            {t("adminRequests.merge_confirm")}
          </Button>
        </div>

        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    </Drawer>
  );
}

export default RequestEditDrawer;