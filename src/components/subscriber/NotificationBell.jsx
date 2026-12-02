import { Link, useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/AuthContext";
import { useNotifications } from "@/hooks/useEngagement";
import { formatLocal } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** /title/{slug} inside a notification becomes a real app link. */
function targetFor(link) {
  const match = /^\/title\/([^/?#]+)/.exec(String(link ?? ""));
  return match ? { to: "/title/$slug", params: { slug: match[1] } } : null;
}

/** The header bell: unread badge, the latest notifications, mark all read. */
export function NotificationBell() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const { items, unread, markRead, markAllRead } = useNotifications(!isLoadingAuth && isAuthenticated);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("common.notifications")}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors duration-150 hover:bg-white/10"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -end-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-brand-on">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 border-line bg-surface-elevated text-ink">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
            {t("common.notifications")}
          </span>
          {unread > 0 ? (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              className="text-[12px] font-medium text-brand hover:underline"
            >
              {t("notifications.mark_all_read")}
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="bg-line" />
        {items.length ? (
          items.slice(0, 8).map((row) => {
            const target = targetFor(row.link);
            return (
              <DropdownMenuItem
                key={row.id}
                className={cn(
                  "flex flex-col items-start gap-0.5 py-2 text-sm focus:bg-white/10",
                  !row.read_at && "bg-white/5",
                )}
                onClick={() => {
                  if (!row.read_at) markRead.mutate(row.id);
                  if (target) navigate(target);
                }}
              >
                <span className="flex w-full items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      row.read_at ? "bg-transparent" : "bg-brand",
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{row.title}</span>
                  <span className="shrink-0 text-[11px] text-ink-subtle">
                    {formatLocal(row.created_date)}
                  </span>
                </span>
                {row.body ? (
                  <span className="clamp-2 ps-3.5 text-[12px] text-ink-muted">{row.body}</span>
                ) : null}
              </DropdownMenuItem>
            );
          })
        ) : (
          <p className="px-2 py-4 text-center text-[13px] text-ink-muted">{t("notifications.empty")}</p>
        )}
        <DropdownMenuSeparator className="bg-line" />
        <DropdownMenuItem asChild className="text-sm focus:bg-white/10">
          <Link to="/account/history">{t("notifications.view_history")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default NotificationBell;