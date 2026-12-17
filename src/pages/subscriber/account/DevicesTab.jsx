import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAuth } from "@/lib/AuthContext";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { deviceService } from "@/services/deviceService";
import { t } from "@/i18n";

/** /account/devices — end every session of this account, this one included. */
export function DevicesTab() {
  const { logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const signOutAll = useServiceMutation(deviceService.signOutAll);

  return (
    <div className="rounded-card border border-line p-5">
      <h2 className="font-display text-[16px] font-semibold text-ink">{t("account.devices.sign_out_all")}</h2>
      <p className="mt-1 max-w-xl text-sm text-ink-muted">{t("account.devices.sign_out_all_help")}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
          {t("account.devices.sign_out_all")}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => logout()}>
          {t("account.devices.sign_out")}
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("account.devices.sign_out_all_title")}
        description={t("account.devices.sign_out_all_message")}
        confirmLabel={t("account.devices.sign_out_all")}
        onConfirm={async () => {
          await signOutAll.mutateAsync();
          logout();
        }}
      />
    </div>
  );
}

export default DevicesTab;
