import { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { Image } from "@/components/ui/image";
import { AvatarFormModal } from "@/components/admin/profiles/AvatarFormModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminAvatars } from "@/hooks/useAdminAvatars";
import { t } from "@/i18n";

/** Avatars tab: the artwork a profile can pick, kids-safe flagged. */
export function AvatarsTab() {
  const access = useAccess();
  const canEdit = access.can("profiles_devices", "edit");
  const query = useAdminAvatars();
  const [editing, setEditing] = useState(null);

  const columns = [
    {
      key: "image_url",
      header: "",
      render: (row) => (
        <div className="h-10 w-10 overflow-hidden rounded-card border border-line bg-surface">
          {row.image_url ? (
            <Image src={row.image_url} alt="" className="h-full w-full" fittingType="fill" />
          ) : null}
        </div>
      ),
    },
    { key: "name", header: t("admin.profiles_devices_page.name"), render: (row) => row.name },
    {
      key: "is_kids_safe",
      header: t("admin.profiles_devices_page.kids_safe"),
      render: (row) => (
        <Badge variant={row.is_kids_safe ? "info" : "neutral"}>
          {row.is_kids_safe ? t("common.yes") : t("common.no")}
        </Badge>
      ),
    },
    {
      key: "is_active",
      header: t("admin.profiles_devices_page.is_active"),
      render: (row) => (
        <Badge variant={row.is_active ? "success" : "neutral"}>
          {row.is_active ? t("common.on") : t("common.off")}
        </Badge>
      ),
    },
    { key: "sort_order", header: t("admin.profiles_devices_page.sort_order"), render: (row) => row.sort_order ?? 0 },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
            {t("common.edit")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      {canEdit ? (
        <div className="mb-4 flex justify-end">
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("admin.profiles_devices_page.avatar_new")}
          </Button>
        </div>
      ) : null}

      <QueryState
        query={query}
        isEmpty={(rows) => rows.length === 0}
        empty={{
          title: t("admin.profiles_devices_page.avatars_empty"),
          message: t("admin.profiles_devices_page.avatars_empty_help"),
        }}
      >
        {(data) => <DataTable columns={columns} rows={data.items} />}
      </QueryState>

      <AvatarFormModal
        avatar={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </div>
  );
}

export default AvatarsTab;