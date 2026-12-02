import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Play } from "lucide-react";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { useAccess } from "@/hooks/useAccess";
import { settingsService } from "@/services/settingsService";
import { featureFlagService } from "@/services/featureFlagService";
import { providerService } from "@/services/providerService";
import { auditService } from "@/services/auditService";
import { integrationService } from "@/services/integrationService";
import { messageService } from "@/services/messageService";
import { roleService } from "@/services/roleService";
import { staffService } from "@/services/staffService";
import { t } from "@/i18n";

const PROBES = [
  { label: "settings_list", run: () => settingsService.listForAdmin() },
  { label: "featureFlags_list", run: () => featureFlagService.listForAdmin() },
  { label: "providers_list", run: () => providerService.list() },
  { label: "audit_list", run: () => auditService.list({}) },
  { label: "integration_listEvents", run: () => integrationService.listEvents({}) },
  { label: "devMailbox_list", run: () => messageService.listMailbox({}) },
  { label: "roles_list", run: () => roleService.list() },
  { label: "staff_list", run: () => staffService.list() },
];

function statusVariant(status) {
  if (status === 200) return "success";
  if (status === 401) return "warning";
  if (status === 403) return "danger";
  return "neutral";
}

/** One function call, showing the HTTP status and the answer it got. */
function ProbeRow({ probe }) {
  const [result, setResult] = useState(null);
  const call = useMutation({
    mutationFn: probe.run,
    onSuccess: (data) => setResult({ status: 200, body: data }),
    onError: (error) => setResult({ status: error?.code === "unauthenticated" ? 401 : 403, body: { code: error?.code, message: error?.message } }),
  });

  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[13px] text-ink">{probe.label}</span>
        <div className="flex items-center gap-2">
          {result ? (
            <Badge variant={statusVariant(result.status)}>{result.status}</Badge>
          ) : null}
          <Button variant="secondary" size="sm" loading={call.isPending} onClick={() => call.mutate()}>
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {t("admin.probe.call")}
          </Button>
        </div>
      </div>
      <p className="mt-2 text-[12px] text-ink-subtle">
        {result ? t("admin.probe.result") : t("admin.probe.idle")}
      </p>
      {result ? (
        <pre className="mt-2 max-h-48 overflow-auto rounded-field bg-background p-2 text-[11px] text-ink-muted">
          {JSON.stringify(result.body, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

/** /dev/permission-probe — what the backend actually allows for this user. */
export function PermissionProbePage() {
  const access = useAccess();
  const [writeResult, setWriteResult] = useState(null);

  const writeProbe = useMutation({
    mutationFn: () =>
      settingsService.upsert({
        key: "dev.permission_probe",
        value: "ok",
        value_type: "string",
        description: "Written by the development permission probe.",
        is_public: false,
      }),
    onSuccess: (data) => setWriteResult({ status: 200, body: data }),
    onError: (error) =>
      setWriteResult({
        status: error?.code === "unauthenticated" ? 401 : error?.code === "forbidden" ? 403 : 500,
        body: { code: error?.code, message: error?.message },
      }),
  });

  const permissionRows = Object.entries(access.permissions ?? {});

  return (
    <div className="mx-auto w-full max-w-content px-4 py-6 md:px-8">
      <PageHeader
        title={t("admin.probe.title")}
        subtitle={t("admin.probe.subtitle")}
        actions={<DevBadge />}
      />

      {access.isLoading ? (
        <Skeleton className="mt-6 h-40 w-full" />
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <section className="rounded-card border border-line bg-surface p-4">
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("admin.probe.roles")}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {access.roles.length ? (
                access.roles.map((role) => (
                  <Badge key={role} variant="info">
                    {role}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-ink-muted">{t("admin.access.no_roles")}</span>
              )}
            </div>
            <h2 className="mt-4 font-display text-[16px] font-semibold text-ink">
              {t("admin.probe.permissions")}
            </h2>
            <ul className="mt-2 space-y-1 text-[12px] text-ink-muted">
              {permissionRows.length ? (
                permissionRows.map(([module, actions]) => (
                  <li key={module} className="flex items-start justify-between gap-3">
                    <span className="font-mono">{module}</span>
                    <span className="text-end">{actions.join(", ")}</span>
                  </li>
                ))
              ) : (
                <li>{t("admin.probe.no_permissions")}</li>
              )}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("admin.probe.calls")}
            </h2>
            {PROBES.map((probe) => (
              <ProbeRow key={probe.label} probe={probe} />
            ))}
          </section>
        </div>
      )}

      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("admin.probe.write_probe")}
            </h2>
            <p className="text-[13px] text-ink-muted">{t("admin.probe.write_probe_hint")}</p>
          </div>
          <div className="flex items-center gap-2">
            {writeResult ? (
              <Badge variant={statusVariant(writeResult.status)}>{writeResult.status}</Badge>
            ) : null}
            <Button size="sm" loading={writeProbe.isPending} onClick={() => writeProbe.mutate()}>
              {t("admin.probe.run")}
            </Button>
          </div>
        </div>
        {writeResult ? (
          <pre className="mt-3 max-h-40 overflow-auto rounded-field bg-background p-2 text-[11px] text-ink-muted">
            {JSON.stringify(writeResult.body, null, 2)}
          </pre>
        ) : null}
      </section>
    </div>
  );
}

export default PermissionProbePage;