import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Textarea } from "@/components/ui/DsFields";
import { isJson } from "@/components/admin/settings/SettingValueField";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { providerService } from "@/services/providerService";
import { t } from "@/i18n";

/** Edits public_settings for one capability. The mode is never sent. */
export function ProviderSettingsModal({ provider, open, onOpenChange }) {
  const [text, setText] = useState("{}");

  const save = useServiceMutation(providerService.update, {
    successMessageKey: "admin.providers_page.saved",
    invalidateKeys: [["admin", "providers"]],
  });

  useEffect(() => {
    if (!open || !provider) return;
    setText(JSON.stringify(provider.public_settings ?? {}, null, 2));
  }, [open, provider]);

  const valid = isJson(text);

  const handleSave = async () => {
    await save.mutateAsync({
      capability: provider.capability,
      is_enabled: provider.is_enabled,
      public_settings: JSON.parse(text),
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("admin.providers_page.settings_title", { capability: provider?.capability ?? "" })}
      description={t("admin.providers_page.settings_hint")}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={save.isPending} disabled={!valid} onClick={handleSave}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-1.5 py-2">
        <Textarea
          rows={10}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="font-mono text-[13px]"
          aria-label={t("admin.providers_page.public_settings")}
        />
        <p className={valid ? "text-[12px] text-success" : "text-[12px] text-danger"}>
          {valid ? t("admin.settings_page.json_valid") : t("admin.settings_page.json_invalid")}
        </p>
      </div>
    </Modal>
  );
}

export default ProviderSettingsModal;