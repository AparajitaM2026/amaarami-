import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { AuthError, AuthLink, SubmitButton } from "@/components/auth/parts";
import { AuthShell } from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/DsFields";
import { t } from "@/i18n";

const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";

// /reset-password; the reset email links here with ?token=.
export function ResetPasswordPage() {
  // Read raw: the router's search parser would turn an all-digit token into a number.
  const token = new URLSearchParams(window.location.search).get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(t("auth.signup.passwords_mismatch"));
      return;
    }
    setBusy(true);
    try {
      await base44.auth.resetPassword({ resetToken: token, newPassword: password });
      window.location.href = "/login";
    } catch (err) {
      setError(err?.message || t("auth.reset.failed"));
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthShell
        title={t("auth.reset.invalid_title")}
        subtitle={t("auth.reset.invalid_subtitle")}
        footer={
          <AuthLink to="/forgot-password" returnTo="/">
            {t("auth.reset.request_new")}
          </AuthLink>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">{t("auth.reset.invalid_body")}</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t("auth.reset.title")} subtitle={t("auth.reset.subtitle")}>
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="reset-password" className={labelClass}>
            {t("auth.password")}
          </label>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="reset-confirm" className={labelClass}>
            {t("auth.signup.confirm_password")}
          </label>
          <Input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
        </div>
        <SubmitButton busy={busy} busyLabel={t("auth.reset.busy")}>
          {t("auth.reset.submit")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}

export default ResetPasswordPage;