import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { t } from "@/i18n";

const STATUS_VARIANT = { reviewed: "success", draft: "warning", missing: "neutral" };

/** One dictionary key: its English source and the translation, edited in place. */
export function TranslationRow({ row, dir, selected, onToggle, onSave, saving }) {
  const [value, setValue] = useState(row.value ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    setValue(row.value ?? "");
    setError("");
  }, [row.key, row.value]);

  const dirty = value !== (row.value ?? "");
  const status = row.status ?? "missing";

  const save = async (nextStatus) => {
    setError("");
    try {
      const nextValue = nextStatus ?? (status === "missing" ? "draft" : status);
      await onSave({ key: row.key, value, status: nextValue });
    } catch (saveError) {
      setError(saveError?.message ?? t("adminI18n.row.save_failed"));
    }
  };

  return (
    <tr className="border-b border-line/60 align-top">
      <td className="w-10 py-2.5 pe-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggle(row.key)}
          aria-label={t("adminI18n.row.select", { key: row.key })}
          className="mt-1 h-4 w-4 rounded-sm border-line bg-surface accent-brand"
        />
      </td>
      <td className="py-2.5 pe-3">
        <code className="block break-all text-[12px] text-ink-muted" dir="ltr">
          {row.key}
        </code>
        <p className="mt-1 line-clamp-2 text-[12px] text-ink-subtle" dir="ltr">
          {row.source}
        </p>
      </td>
      <td className="py-2.5 pe-3">
        <Input
          value={value}
          dir={dir}
          aria-label={t("adminI18n.row.translation_of", { key: row.key })}
          placeholder={t("adminI18n.row.placeholder")}
          onChange={(event) => setValue(event.target.value)}
          className="h-10"
        />
        {error ? <p className="mt-1 text-[12px] text-danger">{error}</p> : null}
      </td>
      <td className="w-28 py-2.5 pe-3">
        <Badge variant={STATUS_VARIANT[status] ?? "neutral"}>{t(`adminI18n.status.${status}`)}</Badge>
        {row.origin ? (
          <p className="mt-1 text-[12px] text-ink-subtle">{t(`adminI18n.source.${row.origin}`)}</p>
        ) : null}
      </td>
      <td className="w-40 py-2.5">
        <div className="flex items-center justify-end gap-1.5">
          <Button size="sm" variant="secondary" disabled={!dirty || saving} loading={saving} onClick={() => save()}>
            {t("common.save")}
          </Button>
          <IconButton
            label={t("adminI18n.row.mark_reviewed")}
            size="sm"
            variant="ghost"
            disabled={status === "reviewed" || !(row.value ?? "").trim() || saving}
            onClick={() => save("reviewed")}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </td>
    </tr>
  );
}

export default TranslationRow;