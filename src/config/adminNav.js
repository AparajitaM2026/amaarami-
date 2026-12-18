import {
  Activity,
  BarChart3,
  Clapperboard,
  Bell,
  CreditCard,
  Download,
  Film,
  FileSearch,
  FileText,
  Flag,
  Image as ImageIcon,
  Inbox,
  Layers,
  Languages,
  LayoutDashboard,
  LayoutList,
  LifeBuoy,
  Mail,
  Megaphone,
  MonitorSmartphone,
  Palette,
  PieChart,
  Plug,
  Receipt,
  Repeat,
  Radio,
  Rows3,
  ScrollText,
  Settings,
  ShieldCheck,
  ShieldQuestion,
  Tag,
  Ticket,
  Tv,
  Undo2,
  User,
  UserCog,
  Users,
  Video,
} from "lucide-react";
import { FREE_ACCESS, SELLS_PLANS } from "@/config/access";

/**
 * Sections with nothing behind them while the site is free with ads: selling
 * plans, and tools whose backend was never built. AdminRoute sends their
 * addresses to the dashboard.
 */
const HIDDEN_WHEN_FREE = new Set([
  "collections",
  "people",
  "rights",
  ...(SELLS_PLANS ? [] : ["plans", "transactions"]),
  "invoices",
  "refunds",
  "coupons",
  "campaigns",
  "notifications",
  "templates",
  "analytics",
  "reports",
  "staff_roles",
  "translations",
  "feature_flags",
  "providers",
  "integration_events",
  "dev_mailbox",
]);

/**
 * Admin navigation. `key` values are stable — later steps hide items by
 * permission using these exact keys.
 */
const ALL_SECTIONS = [
  {
    group: "overview",
    labelKey: "admin.groups.overview",
    items: [{ key: "dashboard", labelKey: "admin.nav.dashboard", path: "/admin", Icon: LayoutDashboard }],
  },
  {
    group: "content",
    labelKey: "admin.groups.content",
    items: [
      { key: "titles", labelKey: "admin.nav.titles", path: "/admin/content/titles", Icon: Film },
      { key: "series", labelKey: "admin.nav.series", path: "/admin/content/series", Icon: Tv },
      { key: "collections", labelKey: "admin.nav.collections", path: "/admin/content/collections", Icon: Layers },
      { key: "people", labelKey: "admin.nav.people", path: "/admin/content/people", Icon: User },
      { key: "genres_tags", labelKey: "admin.nav.genres_tags", path: "/admin/content/genres-tags", Icon: Tag },
      { key: "video_assets", labelKey: "admin.nav.video_assets", path: "/admin/content/video-assets", Icon: Video },
      { key: "rights", labelKey: "admin.nav.rights", path: "/admin/content/rights", Icon: ScrollText },
      { key: "publishing", labelKey: "admin.nav.publishing", path: "/admin/content/publishing", Icon: LayoutList },
      { key: "live_channels", labelKey: "admin.nav.live_channels", path: "/admin/content/live-channels", Icon: Radio },
      { key: "shorts", labelKey: "admin.nav.shorts", path: "/admin/content/shorts", Icon: Clapperboard },
      { key: "help_articles", labelKey: "admin.nav.help_articles", path: "/admin/content/help", Icon: LifeBuoy },
      { key: "content_requests", labelKey: "admin.nav.content_requests", path: "/admin/content/requests", Icon: FileSearch },
    ],
  },
  {
    group: "experience",
    labelKey: "admin.groups.experience",
    items: [
      { key: "homepage_rows", labelKey: "admin.nav.homepage_rows", path: "/admin/experience/homepage-rows", Icon: Rows3 },
      { key: "banners", labelKey: "admin.nav.banners", path: "/admin/experience/banners", Icon: ImageIcon },
    ],
  },
  {
    group: "subscribers",
    labelKey: "admin.groups.subscribers",
    items: [
      { key: "subscribers", labelKey: "admin.nav.subscribers", path: "/admin/subscribers/subscribers", Icon: Users },
      { key: "users", labelKey: "admin.nav.users", path: "/admin/subscribers/users", Icon: ShieldCheck },
      { key: "profiles_devices", labelKey: "admin.nav.profiles_devices", path: "/admin/subscribers/profiles-devices", Icon: MonitorSmartphone },
      { key: "support_tickets", labelKey: "admin.nav.support_tickets", path: "/admin/subscribers/support-tickets", Icon: LifeBuoy },
      { key: "canned_replies", labelKey: "admin.nav.canned_replies", path: "/admin/subscribers/canned-replies", Icon: Mail },
      { key: "data_requests", labelKey: "admin.nav.data_requests", path: "/admin/subscribers/data-requests", Icon: FileSearch },
    ],
  },
  {
    group: "monetisation",
    labelKey: "admin.groups.monetisation",
    items: [
      { key: "plans", labelKey: "admin.nav.plans", path: "/admin/monetisation/plans", Icon: CreditCard },
      { key: "subscriptions", labelKey: "admin.nav.subscriptions", path: "/admin/monetisation/subscriptions", Icon: Repeat },
      { key: "transactions", labelKey: "admin.nav.transactions", path: "/admin/monetisation/transactions", Icon: Receipt },
      { key: "invoices", labelKey: "admin.nav.invoices", path: "/admin/monetisation/invoices", Icon: FileText },
      { key: "refunds", labelKey: "admin.nav.refunds", path: "/admin/monetisation/refunds", Icon: Undo2 },
      { key: "coupons", labelKey: "admin.nav.coupons", path: "/admin/monetisation/coupons", Icon: Ticket },
      { key: "campaigns", labelKey: "admin.nav.campaigns", path: "/admin/monetisation/campaigns", Icon: Megaphone },
    ],
  },
  {
    group: "engagement",
    labelKey: "admin.groups.engagement",
    items: [
      { key: "notifications", labelKey: "admin.nav.notifications", path: "/admin/engagement/notifications", Icon: Bell },
      { key: "templates", labelKey: "admin.nav.templates", path: "/admin/engagement/templates", Icon: Mail },
    ],
  },
  {
    group: "insights",
    labelKey: "admin.groups.insights",
    items: [
      { key: "analytics", labelKey: "admin.nav.analytics", path: "/admin/insights/analytics", Icon: BarChart3 },
      { key: "reports", labelKey: "admin.nav.reports", path: "/admin/insights/reports", Icon: PieChart },
      { key: "exports", labelKey: "admin.nav.exports", path: "/admin/insights/exports", Icon: Download },
    ],
  },
  {
    group: "system",
    labelKey: "admin.groups.system",
    items: [
      { key: "staff_roles", labelKey: "admin.nav.staff_roles", path: "/admin/system/staff-roles", Icon: UserCog },
      { key: "translations", labelKey: "admin.nav.translations", path: "/admin/system/translations", Icon: Languages },
      { key: "settings", labelKey: "admin.nav.settings", path: "/admin/system/settings", Icon: Settings },
      { key: "feature_flags", labelKey: "admin.nav.feature_flags", path: "/admin/system/feature-flags", Icon: Flag },
      { key: "providers", labelKey: "admin.nav.providers", path: "/admin/system/providers", Icon: Plug },
      { key: "integration_events", labelKey: "admin.nav.integration_events", path: "/admin/system/integration-events", Icon: Activity },
      { key: "audit_log", labelKey: "admin.nav.audit_log", path: "/admin/system/audit-log", Icon: ScrollText },
      { key: "dev_mailbox", labelKey: "admin.nav.dev_mailbox", path: "/admin/system/dev-mailbox", Icon: Inbox },
    ],
  },
];

export const ADMIN_NAV = ALL_SECTIONS.map((section) => ({
  ...section,
  items: section.items.filter((item) => !FREE_ACCESS || !HIDDEN_WHEN_FREE.has(item.key)),
})).filter((section) => section.items.length > 0);

/**
 * Developer tools shown in the sidebar outside production only. These are not
 * permission modules: every staff member sees them in development.
 */
export const DEV_NAV = [
  {
    key: "dev_design_system",
    labelKey: "admin.nav.dev_design_system",
    path: "/dev/design-system",
    Icon: Palette,
  },
  {
    key: "dev_permission_probe",
    labelKey: "admin.nav.dev_permission_probe",
    path: "/dev/permission-probe",
    Icon: ShieldQuestion,
  },
];

export const ADMIN_NAV_FLAT = ADMIN_NAV.flatMap((section) =>
  section.items.map((item) => ({ ...item, group: section.group, groupLabelKey: section.labelKey })),
);

export function findNavItem(pathname) {
  return ADMIN_NAV_FLAT.find((item) =>
    item.path === "/admin" ? pathname === "/admin" : pathname.startsWith(item.path),
  );
}

export default ADMIN_NAV;