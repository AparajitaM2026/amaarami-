import { Link } from "@tanstack/react-router";
import { brand } from "@/config/brand";

/** Centered shell for the sign-in, sign-up and password-reset form layouts. */
export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="page-x flex h-16 items-center">
        <Link
          to="/"
          className="font-display text-[13px] font-bold uppercase tracking-[0.22em] text-ink"
        >
          {brand.wordmark}
        </Link>
      </header>

      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-d4 font-semibold text-ink">{title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-6 text-sm text-ink-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}

export default AuthShell;