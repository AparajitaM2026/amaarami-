import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/DsButton";
import { GoogleIcon } from "./GoogleIcon";
import { loginWithGoogle } from "@/lib/authMfa";
import { returnToSearch } from "@/lib/authReturnTo";
import { t } from "@/i18n";

// Small pieces the auth pages share.

export function AuthError({ children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-field border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger"
    >
      {children}
    </div>
  );
}

export function SubmitButton({ busy, busyLabel, children, ...props }) {
  return (
    <Button type="submit" size="lg" className="w-full" loading={busy} {...props}>
      {busy ? busyLabel : children}
    </Button>
  );
}

export function GoogleButton({ returnTo, onError }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      className="mb-5 w-full"
      onClick={() =>
        loginWithGoogle(returnTo).catch((err) => onError(err.message || "Unable to sign in with Google"))
      }
    >
      <GoogleIcon className="me-2 h-5 w-5" />
      {t("auth.google")}
    </Button>
  );
}

export function OrDivider() {
  return (
    <div className="relative mb-5">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-line" />
      </div>
      <div className="relative flex justify-center text-[12px] uppercase tracking-[0.08em]">
        <span className="bg-background px-3 text-ink-subtle">{t("auth.or")}</span>
      </div>
    </div>
  );
}

// A link between auth screens that carries the way back (?returnTo=) along.
export function AuthLink({ to, returnTo, className = "font-medium text-brand hover:text-brand-hover", children }) {
  return (
    <Link to={to} search={returnToSearch(returnTo)} className={className}>
      {children}
    </Link>
  );
}