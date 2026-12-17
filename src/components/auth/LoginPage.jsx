import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AuthError, AuthLink, GoogleButton, OrDivider, SubmitButton } from "@/components/auth/parts";
import { AuthShell } from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/DsFields";
import { continueMfa, loginWithMfa } from "@/lib/authMfa";
import { safeReturnTo } from "@/lib/authReturnTo";
import { AFTER_AUTH, finishAuth } from "@/lib/finishAuth";
import { t } from "@/i18n";

const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";

// /login. ?returnTo= (or the platform's ?from_url=) is where the visitor goes
// after signing in; with neither, the account's profiles are shown.
export function LoginPage() {
  const returnTo = safeReturnTo();
  const destination = returnTo && returnTo !== "/" ? returnTo : AFTER_AUTH;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlError = params.get("error");
    if (urlError) setError(urlError);
    const token = params.get("token") || params.get("access_token");
    if (token) {
      setBusy(true);
      try {
        window.localStorage.setItem("base44_access_token", token);
        window.localStorage.setItem("token", token);
        if (typeof base44?.auth?.setToken === "function") {
          base44.auth.setToken(token);
        }
        const target = params.get("returnTo") || returnTo || "/";
        finishAuth(target);
      } catch (err) {
        console.error("Token persist failed:", err);
        setError("Failed to sign in with Google token");
        setBusy(false);
      }
    }
  }, [returnTo]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      console.log("[LoginPage] submit called with:", email);
      const result = await loginWithMfa(email, password);
      console.log("[LoginPage] loginWithMfa result:", result);
      if (result.mfa_required) {
        await continueMfa(result, destination);
        return;
      }
      console.log("[LoginPage] calling finishAuth...");
      await finishAuth(returnTo);
    } catch (err) {
      console.error("[LoginPage] CAUGHT ERROR:", err);
      setError(err?.message || t("auth.login.invalid"));
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title={t("auth.login.title")}
      subtitle={t("auth.login.subtitle")}
      footer={
        <p>
          {t("auth.login.no_account")}{" "}
          <AuthLink to="/signup" returnTo={returnTo}>
            {t("auth.login.create")}
          </AuthLink>
        </p>
      }
    >
      <GoogleButton returnTo={returnTo} onError={setError} />
      <OrDivider />
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className={labelClass}>
            {t("auth.email")}
          </label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.email_placeholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="block text-[13px] font-medium text-ink">
              {t("auth.password")}
            </label>
            <AuthLink
              to="/forgot-password"
              returnTo={returnTo}
              className="text-[12px] text-ink-muted transition-colors duration-150 hover:text-ink"
            >
              {t("auth.login.forgot")}
            </AuthLink>
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <SubmitButton busy={busy} busyLabel={t("auth.login.busy")}>
          {t("auth.login.submit")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}

export default LoginPage;