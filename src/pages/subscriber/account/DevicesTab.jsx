import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MonitorSmartphone } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { QueryState } from "@/components/ui/QueryState";
import { useAuth } from "@/lib/AuthContext";
import { useMyDevices, MY_DEVICES_KEY } from "@/hooks/useMyDevices";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { deviceService } from "@/services/deviceService";
import { getDeviceKey } from "@/lib/deviceKey";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** /account/devices — every device on the account, with revoke. */
export function DevicesTab() {
  const query = useMyDevices();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [deviceKey, setDeviceKey] = useState(null);
  const [revoking, setRevoking] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => setDeviceKey(getDeviceKey()), []);

  const revoke = useServiceMutation(deviceService.revoke, {
    successMessageKey: "account.devices.revoked",
    invalidateKeys: [MY_DEVICES_KEY],
  });
  const signOutAll = useServiceMutation(deviceService.signOutAll, {
    successMessageKey: "account.devices.signed_out_all",
    invalidateKeys: [MY_DEVICES_KEY],
  });

  const devices = Array.isArray(query.data?.items) ? query.data.items : [];
  const others = devices.filter(
    (device) => device.status === "active" && device.device_key !== deviceKey,
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{t("account.devices.subtitle")}</p>
        {others.length ? (
          <Button variant="secondary" size="sm" onClick={() => setConfirmAll(true)}>
            {t("account.devices.sign_out_all")}
          </Button>
        ) : null}
      </div>

      <div className="mt-4">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{
            icon: MonitorSmartphone,
            title: t("account.devices.empty_title"),
            message: t("account.devices.empty_message"),
          }}
        >
          {(data) => (
            <ul className="divide-y divide-line rounded-card border border-line">
              {data.items.map((device) => {
                const current = device.device_key === deviceKey;
                return (
                  <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-ink">
                          {device.device_name || device.device_key}
                        </span>
                        {current ? <Badge variant="info">{t("account.devices.current")}</Badge> : null}
                        {device.status === "revoked" ? (
                          <Badge variant="danger">{t("account.devices.revoked_badge")}</Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[13px] text-ink-muted">
                        {[device.platform, device.device_type, device.last_country]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="text-[12px] text-ink-subtle">
                        {t("account.devices.last_seen")}:{" "}
                        {formatLocal(device.last_seen_at) || t("account.devices.never")}
                      </p>
                    </div>
                    {current ? (
                      <Button variant="secondary" size="sm" onClick={() => logout()}>
                        {t("account.devices.sign_out")}
                      </Button>
                    ) : device.status === "active" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger"
                        onClick={() => setRevoking(device)}
                      >
                        {t("account.devices.revoke")}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryState>
      </div>

      <ConfirmDialog
        open={Boolean(revoking)}
        onOpenChange={(open) => {
          if (!open) setRevoking(null);
        }}
        title={t("account.devices.revoke_title")}
        description={t("account.devices.revoke_message")}
        confirmLabel={t("account.devices.revoke")}
        onConfirm={async () => {
          await revoke.mutateAsync(revoking.id);
          setRevoking(null);
        }}
      />

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t("account.devices.sign_out_all_title")}
        description={t("account.devices.sign_out_all_message")}
        confirmLabel={t("account.devices.sign_out_all")}
        onConfirm={async () => {
          await signOutAll.mutateAsync(deviceKey);
          queryClient.invalidateQueries({ queryKey: MY_DEVICES_KEY });
        }}
      />
    </div>
  );
}

export default DevicesTab;