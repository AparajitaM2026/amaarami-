import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TITLES_KEY } from "@/hooks/useCatalogueTitles";
import { TITLE_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

/** Creates the draft a new movie or series starts as, then opens its editor. */
export function NewTitleModal({ open, onOpenChange, type, onCreated }) {
  const [form, setForm] = useState({ original_title: "", release_year: "" });
  const create = useServiceMutation(catalogueService.createTitle, {
    successMessageKey: "catalogue.title.created",
    invalidateKeys: [TITLES_KEY],
  });

  useEffect(() => {
    if (open) setForm({ original_title: "", release_year: "" });
  }, [open]);

  const submit = async () => {
    const title = await create.mutateAsync({
      type,
      original_title: form.original_title,
      ...(form.release_year ? { release_year: Number(form.release_year) } : {}),
    });
    onOpenChange(false);
    onCreated?.(title);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(type === TITLE_TYPE[1] ? "catalogue.title.new_series" : "catalogue.title.new_movie")}
      description={t("catalogue.title.new_subtitle")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={create.isPending} disabled={!form.original_title.trim()}>
            {t("catalogue.title.create")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.original_title")}</span>
          <Input
            autoFocus
            value={form.original_title}
            onChange={(event) =>
              setForm((current) => ({ ...current, original_title: event.target.value }))
            }
            placeholder={t("catalogue.title.original_title_placeholder")}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.title.release_year")}</span>
          <Input
            value={form.release_year}
            onChange={(event) =>
              setForm((current) => ({ ...current, release_year: event.target.value }))
            }
            inputMode="numeric"
            placeholder="2026"
          />
        </label>
      </div>
    </Modal>
  );
}

export default NewTitleModal;