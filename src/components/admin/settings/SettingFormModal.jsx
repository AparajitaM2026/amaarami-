import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { SettingValueField, isJson } from "@/components/admin/settings/SettingValueField";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { settingsService } from "@/services/settingsService";
import { SETTING_VALUE_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

const EMPTY = { key: "", value: "", value_type: "string", description: "", is_public: false };
const TYPE_DEFAULTS = { string: "", number: "0", boolean: "false", json: "{}" };

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";

export function SettingFormModal({ setting, open, onOpenChange }) {
  const isNew = !setting?.id;
  const [form, setForm] = useState(EMPTY);

  const save = useServiceMutation(settingsService.upsert, {
    successMessageKey: "admin.settings_page.saved",
    invalidateKeys: [
      ["admin", "settings"],
      ["settings", "public"],
      ["system", "health"],
    ],
  });

  useEffect(() => {
    if (!open) return;
    setForm(
      setting?.id
        ? {
            key: setting.key,
            value: setting.value,
            value_type: setting.value_type,
            description: setting.description ?? "",
            is_public: setting.is_public === true,
          }
        : EMPTY,
    );
  }, [open, setting]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  const handleSave = async () => {
    await save.mutateAsync({
      key: form.key.trim(),
      value: form.value,
      value_type: form.value_type,
      description: form.description,
      is_public: form.is_public,
    });
    onOpenChange(false);
  };

  const invalidJson = form.value_type === "json" && !isJson(form.value);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isNew ? t("admin.settings_page.create_title") : t("admin.settings_page.edit_title")}
      description={isNew ? t("admin.settings_page.key_hint") : t("admin.settings_page.key_locked")}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            size="sm"
            loading={save.isPending}
            disabled={!form.key.trim() || invalidJson}
            onClick={handleSave}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.settings_page.key")}</span>
          <Input
            value={form.key}
            readOnly={!isNew}
            disabled={!isNew}
            placeholder={t("admin.settings_page.key_placeholder")}
            onChange={(event) => update({ key: event.target.value })}
            className="font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.settings_page.type")}</span>
          <Select
            value={form.value_type}
            onValueChange={(value) => update({ value_type: value, value: TYPE_DEFAULTS[value] })}
            options={SETTING_VALUE_TYPE.map((value) => ({ value, label: value }))}
          />
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.settings_page.value")}</span>
          <SettingValueField
            valueType={form.value_type}
            value={form.value}
            onChange={(value) => update({ value })}
          />
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.settings_page.description")}</span>
          <Input
            value={form.description}
            maxLength={300}
            onChange={(event) => update({ description: event.target.value })}
          />
        </div>

        <Switch
          checked={form.is_public}
          onCheckedChange={(checked) => update({ is_public: checked })}
          label={t("admin.settings_page.is_public")}
        />
      </div>
    </Modal>
  );
}

export default SettingFormModal;