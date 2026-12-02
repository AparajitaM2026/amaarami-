import { useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/DsButton";
import { Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { QueryState } from "@/components/ui/QueryState";
import { TagModal } from "@/components/catalogue/reference/TagModal";
import { TAGS_KEY, useTags } from "@/hooks/useCatalogueReference";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TAG_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

const TYPE_VARIANT = { tag: "neutral", mood: "info", category: "warning" };

/** Tags with a type filter, add, edit and delete. */
export function TagsTab() {
  const query = useTags();
  const access = useAccess();
  const canEdit = access.can("genres_tags", "edit");
  const canDelete = access.can("genres_tags", "delete");
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const remove = useServiceMutation(catalogueService.deleteTag, {
    successMessageKey: "catalogue.tag.deleted",
    invalidateKeys: [TAGS_KEY],
  });

  const rows = (query.data?.items ?? []).filter((row) => type === "all" || row.tag_type === type);

  const columns = [
    { key: "name", header: t("catalogue.tag.name") },
    {
      key: "tag_type",
      header: t("catalogue.tag.type"),
      render: (row) => (
        <Badge variant={TYPE_VARIANT[row.tag_type] ?? "neutral"}>
          {t(`catalogue.tag_type.${row.tag_type}`)}
        </Badge>
      ),
    },
    {
      key: "slug",
      header: t("catalogue.common.slug"),
      className: "font-mono text-[12px] text-ink-muted",
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={!canEdit}
            onClick={() => {
              setEditing(row);
              setOpen(true);
            }}
          >
            {t("common.edit")}
          </Button>
          <Button variant="ghost" size="sm" disabled={!canDelete} onClick={() => setPendingDelete(row)}>
            {t("common.remove")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-52">
          <Select
            value={type}
            onValueChange={setType}
            options={[
              { value: "all", label: t("catalogue.tag.all_types") },
              ...TAG_TYPE.map((value) => ({ value, label: t(`catalogue.tag_type.${value}`) })),
            ]}
          />
        </div>
        <Button
          size="sm"
          disabled={!canEdit}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          {t("catalogue.reference.new_tag")}
        </Button>
      </div>

      <QueryState
        query={query}
        isEmpty={() => rows.length === 0}
        empty={{ title: t("catalogue.tag.empty_title"), message: t("catalogue.tag.empty_message") }}
      >
        {() => <DataTable columns={columns} rows={rows} />}
      </QueryState>

      <TagModal open={open} onOpenChange={setOpen} tag={editing} />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => !next && setPendingDelete(null)}
        title={t("catalogue.tag.delete_title")}
        description={t("catalogue.tag.delete_body", { name: pendingDelete?.name ?? "" })}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default TagsTab;