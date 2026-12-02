import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { AuthLink, SubmitButton } from "@/components/auth/parts";
import { AuthShell } from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/DsFields";
import { safeReturnTo } from "@/lib/authReturnTo";
import { t } from "@/i18n";

const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";

// /forgot-password. Always ends in the generic message: the API never reveals
// whether the email is registered, and neither should the UI.
export function ForgotPasswordPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await base44.auth.resetPasswordRequest(email);
    } catch {
      // Same outcome either way.
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <AuthShell
      title={t("auth.forgot.title")}
      subtitle={t("auth.forgot.subtitle")}
      footer={
        <AuthLink to="/login" returnTo={returnTo}>
          {t("auth.forgot.back")}
        </AuthLink>
      }
    >
      {sent ? (
        <p className="text-sm leading-relaxed text-ink-muted">{t("auth.forgot.sent")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="forgot-email" className={labelClass}>
              {t("auth.email")}
            </label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder={t("auth.email_placeholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <SubmitButton busy={busy} busyLabel={t("auth.forgot.busy")}>
            {t("auth.forgot.submit")}
          </SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}

export default ForgotPasswordPage;