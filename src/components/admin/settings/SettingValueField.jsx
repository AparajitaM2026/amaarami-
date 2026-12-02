import { Input, Switch, Textarea } from "@/components/ui/DsFields";
import { t } from "@/i18n";

export function isJson(value) {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

/** The editor a setting's value gets, chosen by its value_type. */
export function SettingValueField({ valueType, value, onChange }) {
  if (valueType === "boolean") {
    return (
      <Switch
        checked={value === "true"}
        onCheckedChange={(checked) => onChange(checked ? "true" : "false")}
        label={value === "true" ? "true" : "false"}
      />
    );
  }

  if (valueType === "number") {
    return (
      <Input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  if (valueType === "json") {
    const valid = isJson(value);
    return (
      <div className="space-y-1.5">
        <Textarea
          rows={5}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="font-mono text-[13px]"
        />
        <p className={valid ? "text-[12px] text-success" : "text-[12px] text-danger"}>
          {valid ? t("admin.settings_page.json_valid") : t("admin.settings_page.json_invalid")}
        </p>
      </div>
    );
  }

  return <Input value={value} onChange={(event) => onChange(event.target.value)} />;
}

export default SettingValueField;