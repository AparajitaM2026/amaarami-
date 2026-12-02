import { useState } from "react";
import { Check, GripVertical, Pencil, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { AvatarArt } from "@/components/profiles/AvatarArt";
import { CREDIT_ROLE } from "@/domain/enums";
import { t } from "@/i18n";

const ROLE_OPTIONS = CREDIT_ROLE.map((role) => ({
  value: role,
  label: t(`catalogue.credit_role.${role}`),
}));

/** One credit: drag handle, photo, name, role and character, edit and remove. */
export function CreditRow({ credit, canEdit, dragHandleProps, onChange, onRemove }) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-3 px-3 py-2">
      <span
        {...dragHandleProps}
        className="cursor-grab text-ink-subtle active:cursor-grabbing"
        aria-hidden="true"
      >
        <GripVertical className="h-4 w-4" />
      </span>

      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white/10">
        <AvatarArt url={credit.photo_url} name={credit.name} />
      </span>

      <span className="min-w-0 flex-1 truncate text-sm text-ink">{credit.name}</span>

      {editing ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="w-40">
            <Select
              value={credit.credit_role}
              onValueChange={(value) => onChange({ credit_role: value })}
              options={ROLE_OPTIONS}
            />
          </div>
          {credit.credit_role === "actor" ? (
            <div className="w-48">
              <Input
                value={credit.character_name}
                maxLength={120}
                placeholder={t("catalogue.credits.character")}
                onChange={(event) => onChange({ character_name: event.target.value })}
              />
            </div>
          ) : null}
          <IconButton
            label={t("catalogue.credits.done")}
            size="sm"
            onClick={() => setEditing(false)}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      ) : (
        <>
          {credit.character_name ? (
            <span className="hidden max-w-40 truncate text-[12px] text-ink-subtle sm:inline">
              {credit.character_name}
            </span>
          ) : null}
          <Badge variant="neutral">{t(`catalogue.credit_role.${credit.credit_role}`)}</Badge>
          <IconButton
            label={t("catalogue.credits.edit")}
            size="sm"
            disabled={!canEdit}
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <IconButton
            label={t("catalogue.credits.remove")}
            size="sm"
            disabled={!canEdit}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </>
      )}
    </div>
  );
}

export default CreditRow;