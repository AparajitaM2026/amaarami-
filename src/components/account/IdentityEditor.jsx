import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { InfoRow } from "@/components/account/InfoRow";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { MY_ACCOUNT_KEY } from "@/hooks/useMyAccount";
import { useAuth } from "@/lib/AuthContext";
import { accountService } from "@/services/accountService";
import { t } from "@/i18n";

/**
 * Name and phone, editable in place. Everything else on the account overview
 * (email, market, currency, billed by) is read-only.
 */
export function IdentityEditor() {
  const { user, refresh } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone: "" });

  const save = useServiceMutation(accountService.updateMe, {
    successMessageKey: "account.overview.saved",
    invalidateKeys: [MY_ACCOUNT_KEY],
  });

  const startEditing = () => {
    setForm({ full_name: user?.full_name ?? "", phone: user?.phone ?? "" });
    setEditing(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    await save.mutateAsync({ full_name: form.full_name, phone: form.phone });
    setEditing(false);
    await refresh();
  };

  if (!editing) {
    return (
      <>
        <InfoRow label={t("account.overview.name")} value={user?.full_name} />
        <InfoRow label={t("account.overview.phone")} value={user?.phone} />
        <div className="flex justify-end py-3">
          <Button variant="secondary" size="sm" onClick={startEditing}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            {t("common.edit")}
          </Button>
        </div>
      </>
    );
  }

  return (
    <form onSubmit={submit} className="border-b border-line py-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-ink-muted">{t("account.overview.name")}</span>
          <Input
            value={form.full_name}
            maxLength={80}
            required
            autoComplete="name"
            onChange={(event) => setForm((current) => ({ ...current, full_name: event.target.value }))}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-ink-muted">{t("account.overview.phone")}</span>
          <Input
            value={form.phone}
            maxLength={30}
            inputMode="tel"
            autoComplete="tel"
            onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
          />
        </label>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" size="sm" loading={save.isPending}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}

export default IdentityEditor;