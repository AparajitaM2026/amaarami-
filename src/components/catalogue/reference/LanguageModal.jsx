import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Switch } from "@/components/ui/DsFields";
import { LANGUAGES_KEY } from "@/hooks/useCatalogueReference";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** Create or edit one language. */
export function LanguageModal({ open, onOpenChange, language }) {
  const [form, setForm] = useState({
    code: "",
    name: "",
    native_name: "",
    is_ui_language: false,
    is_rtl: false,
  });
  const save = useServiceMutation(catalogueService.upsertLanguage, {
    successMessageKey: "catalogue.language.saved",
    invalidateKeys: [LANGUAGES_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      code: language?.code ?? "",
      name: language?.name ?? "",
      native_name: language?.native_name ?? "",
      is_ui_language: language?.is_ui_language === true,
      is_rtl: language?.is_rtl === true,
    });
  }, [open, language]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const toggle = (key) => (checked) => setForm((current) => ({ ...current, [key]: checked }));

  const submit = async () => {
    await save.mutateAsync({ id: language?.id, ...form });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(language ? "catalogue.language.edit_title" : "catalogue.language.new_title")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.language.code")}</span>
          <Input value={form.code} onChange={set("code")} placeholder="sw" maxLength={3} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.language.name")}</span>
          <Input value={form.name} onChange={set("name")} placeholder="Swahili" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.language.native_name")}</span>
          <Input value={form.native_name} onChange={set("native_name")} placeholder="Kiswahili" />
        </label>
        <div className="flex flex-wrap gap-6 sm:col-span-3">
          <Switch
            checked={form.is_ui_language}
            onCheckedChange={toggle("is_ui_language")}
            label={t("catalogue.language.ui_language")}
          />
          <Switch
            checked={form.is_rtl}
            onCheckedChange={toggle("is_rtl")}
            label={t("catalogue.language.rtl")}
          />
        </div>
      </div>
    </Modal>
  );
}

export default LanguageModal;