import { useState, useEffect } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { AuthError, AuthLink, GoogleButton, OrDivider, SubmitButton } from "@/components/auth/parts";
import { AuthShell } from "@/components/layout/AuthShell";
import { Checkbox, Input } from "@/components/ui/DsFields";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { continueMfa } from "@/lib/authMfa";
import { safeReturnTo } from "@/lib/authReturnTo";
import { AFTER_AUTH, finishAuth } from "@/lib/finishAuth";
import { savePendingSignup } from "@/lib/pendingSignup";
import { t } from "@/i18n";

const labelClass = "mb-1.5 block text-[13px] font-medium text-ink";
const isAlreadyVerified = (err) => err?.status === 400 && /already verified/i.test(err?.message ?? "");

/**
 * /signup: register → emailed 6-digit code → verifyOtp → setToken → bootstrap.
 * Registration alone does not sign anyone in, so the code step is never skipped.
 */
export function RegisterPage({ initialEmail = "" }) {
  const returnTo = safeReturnTo();
  const destination = returnTo && returnTo !== "/" ? returnTo : AFTER_AUTH;
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [marketingEmail, setMarketingEmail] = useState(false);
  const [marketingSms, setMarketingSms] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("form");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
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

  async function register(event) {
    event.preventDefault();
    setError("");
    if (!agreed) {
      setError(t("auth.signup.consent_required"));
      return;
    }
    if (password !== confirm) {
      setError(t("auth.signup.passwords_mismatch"));
      return;
    }
    setBusy(true);
    try {
      // Held in sessionStorage and handed to account_bootstrap after sign-in.
      savePendingSignup({
        email,
        consents: {
          terms: true,
          privacy: true,
          marketing_email: marketingEmail,
          marketing_sms: marketingSms,
        },
      });
      await base44.auth.register({ email, password });
      setStep("otp");
    } catch (err) {
      setError(err?.message || t("auth.signup.failed"));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await base44.auth.verifyOtp({ email, otpCode });
      if (result?.mfa_required) {
        await continueMfa(result, destination).catch(() => {
          setStep("already_verified");
          setBusy(false);
        });
        return;
      }
      if (result?.access_token) await base44.auth.setToken(result.access_token);
      await finishAuth(returnTo);
    } catch (err) {
      if (isAlreadyVerified(err)) {
        setStep("already_verified");
        setBusy(false);
      } else {
        setError(err?.message || t("auth.signup.otp_invalid"));
        setBusy(false);
      }
    }
  }

  async function resend() {
    setError("");
    try {
      await base44.auth.resendOtp(email);
      toast(t("auth.signup.otp_resent"), { description: t("auth.signup.otp_resent_body") });
    } catch (err) {
      if (isAlreadyVerified(err)) setStep("already_verified");
      else setError(err?.message || t("auth.signup.otp_invalid"));
    }
  }

  if (step === "already_verified") {
    return (
      <AuthShell
        title={t("auth.signup.title")}
        subtitle={t("auth.signup.subtitle")}
        footer={
          <p>
            <AuthLink to="/login" returnTo={returnTo}>
              {t("auth.signup.sign_in")}
            </AuthLink>
          </p>
        }
      >
        <p className="text-sm text-ink-muted">
          {t("auth.signup.already_verified", { email })}
        </p>
      </AuthShell>
    );
  }

  if (step === "otp") {
    return (
      <AuthShell title={t("auth.signup.otp_title")} subtitle={t("auth.signup.otp_subtitle")}>
        <form onSubmit={verify} className="space-y-5">
          <p className="text-sm text-ink-muted">{t("auth.signup.otp_sent_to", { email })}</p>
          <AuthError>{error}</AuthError>
          <div className="flex justify-center">
            <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot key={index} index={index} />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <SubmitButton busy={busy} busyLabel={t("auth.signup.otp_verifying")} disabled={busy || otpCode.length < 6}>
            {t("auth.signup.otp_verify")}
          </SubmitButton>
          <button
            type="button"
            onClick={resend}
            className="mx-auto block text-[13px] font-medium text-brand hover:text-brand-hover"
          >
            {t("auth.signup.otp_resend")}
          </button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("auth.signup.title")}
      subtitle={t("auth.signup.subtitle")}
      footer={
        <p>
          {t("auth.signup.have_account")}{" "}
          <AuthLink to="/login" returnTo={returnTo}>
            {t("auth.signup.sign_in")}
          </AuthLink>
        </p>
      }
    >
      <GoogleButton returnTo={returnTo} onError={setError} />
      <OrDivider />
      <AuthError>{error}</AuthError>
      <form onSubmit={register} className="space-y-4">
        <div>
          <label htmlFor="signup-email" className={labelClass}>
            {t("auth.email")}
          </label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.email_placeholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
            required
          />
        </div>
        <div>
          <label htmlFor="signup-password" className={labelClass}>
            {t("auth.password")}
          </label>
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
            required
          />
        </div>
        <div>
          <label htmlFor="signup-confirm" className={labelClass}>
            {t("auth.signup.confirm_password")}
          </label>
          <Input
            id="signup-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={busy}
            required
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <Checkbox
            label={t("auth.signup.consent_terms")}
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
          />
          <Checkbox
            label={t("auth.signup.marketing_email")}
            checked={marketingEmail}
            onCheckedChange={(checked) => setMarketingEmail(checked === true)}
          />
          <Checkbox
            label={t("auth.signup.marketing_sms")}
            checked={marketingSms}
            onCheckedChange={(checked) => setMarketingSms(checked === true)}
          />
        </div>

        <SubmitButton busy={busy} busyLabel={t("auth.signup.busy")} disabled={busy || !agreed}>
          {t("auth.signup.submit")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}

export default RegisterPage;