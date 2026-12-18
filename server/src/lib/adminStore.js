import fs from "fs";
import path from "path";
import crypto from "crypto";
import { defaultLegalDocuments, upgradeLegalDocuments } from "../legal/index.js";
import { CANNED_REPLIES, HELP_ARTICLES, HELP_CATEGORIES, replaceDemoRows } from "./supportContent.js";

// ADMIN_STORE_FILE can keep the live data outside the code folder.
const DATA_FILE = process.env.ADMIN_STORE_FILE || path.resolve(process.cwd(), "data", "admin_store.json");

const DEFAULT_STORE = {
  markets: [
    {
      id: "mkt_in",
      code: "IN",
      name: "India & South Asia",
      currency: "INR",
      billing_entity_id: "be_india",
      countries: ["IN", "BD", "NP", "LK", "BT"],
      is_default: true,
      is_active: true,
      sort_order: 1,
    },
    {
      id: "mkt_global",
      code: "GLOBAL",
      name: "Global (Rest of World)",
      currency: "USD",
      billing_entity_id: "be_global",
      countries: ["US", "CA", "AU", "SG", "AE", "MY"],
      is_default: false,
      is_active: true,
      sort_order: 2,
    },
    {
      id: "mkt_uk",
      code: "UK",
      name: "United Kingdom & Europe",
      currency: "GBP",
      billing_entity_id: "be_uk",
      countries: ["GB", "IE", "DE", "FR"],
      is_default: false,
      is_active: true,
      sort_order: 3,
    },
  ],
  tax_rules: [
    {
      id: "tax_in",
      country_code: "IN",
      market_code: "IN",
      name: "GST (Goods & Services Tax)",
      rate_percent: 18.0,
      is_inclusive: true,
      tax_type: "GST",
    },
    {
      id: "tax_gb",
      country_code: "GB",
      market_code: "UK",
      name: "UK VAT",
      rate_percent: 20.0,
      is_inclusive: true,
      tax_type: "VAT",
    },
    {
      id: "tax_us",
      country_code: "US",
      market_code: "GLOBAL",
      name: "US Digital Sales Tax",
      rate_percent: 8.25,
      is_inclusive: false,
      tax_type: "SALES_TAX",
    },
  ],
  roles: [
    {
      id: "role_super_admin",
      name: "Super Admin",
      slug: "super_admin",
      description: "Full operational control of the platform",
      is_system: true,
      user_count: 1,
      permissions: [
        { module: "*", action: "*" },
      ],
    },
    {
      id: "role_content_manager",
      name: "Content Manager",
      slug: "content_manager",
      description: "Catalogue management, metadata authoring and publishing",
      is_system: true,
      user_count: 0,
      permissions: [
        { module: "titles", action: "view" },
        { module: "titles", action: "edit" },
        { module: "titles", action: "create" },
        { module: "titles", action: "publish" },
        { module: "series", action: "edit" },
        { module: "video_assets", action: "view" },
        { module: "video_assets", action: "edit" },
        { module: "homepage_rows", action: "edit" },
        { module: "banners", action: "edit" },
      ],
    },
    {
      id: "role_content_reviewer",
      name: "Content Reviewer",
      slug: "content_reviewer",
      description: "Editorial review and legal clearance approval for media",
      is_system: true,
      user_count: 0,
      permissions: [
        { module: "titles", action: "view" },
        { module: "rights", action: "view" },
        { module: "publishing", action: "view" },
      ],
    },
    {
      id: "role_finance_manager",
      name: "Finance Manager",
      slug: "finance_manager",
      description: "Billing entities, revenue reporting, refunds and tax configurations",
      is_system: true,
      user_count: 0,
      permissions: [
        { module: "plans", action: "view" },
        { module: "plans", action: "edit" },
        { module: "subscriptions", action: "view" },
        { module: "transactions", action: "view" },
        { module: "invoices", action: "view" },
        { module: "refunds", action: "view" },
        { module: "refunds", action: "refund" },
        { module: "coupons", action: "edit" },
        { module: "reports", action: "view" },
      ],
    },
    {
      id: "role_support_agent",
      name: "Support Agent",
      slug: "support_agent",
      description: "Customer support ticket management with masked subscriber emails",
      is_system: true,
      user_count: 0,
      permissions: [
        { module: "support_tickets", action: "view" },
        { module: "support_tickets", action: "edit" },
        { module: "canned_replies", action: "view" },
        { module: "subscribers", action: "view" },
      ],
    },
    {
      id: "role_analyst",
      name: "Analyst",
      slug: "analyst",
      description: "Read-only access to cohorts, retention KPIs and streaming analytics",
      is_system: true,
      user_count: 0,
      permissions: [
        { module: "dashboard", action: "view" },
        { module: "analytics", action: "view" },
        { module: "reports", action: "view" },
        { module: "exports", action: "view" },
      ],
    },
  ],
  staff_assignments: {},
  feature_flags: [
    {
      key: "playback.4k_uhd",
      description: "Enable Ultra HD 4K adaptive HLS streaming bitrate ladder",
      is_enabled: true,
      markets: [],
      updated_at: new Date().toISOString(),
    },
    {
      key: "playback.hdr",
      description: "Dolby Vision & HDR10 high dynamic range colour grading profiles",
      is_enabled: true,
      markets: ["IN", "GLOBAL"],
      updated_at: new Date().toISOString(),
    },
    {
      key: "downloads.offline",
      description: "Permit offline encrypted DRM downloads in progressive web app & native apps",
      is_enabled: true,
      markets: [],
      updated_at: new Date().toISOString(),
    },
    {
      key: "social.watch_party",
      description: "Real-time synchronized group viewing room with WebRTC chat",
      is_enabled: true,
      markets: [],
      updated_at: new Date().toISOString(),
    },
    {
      key: "live.dvr",
      description: "Allow rewinding up to 4 hours of live linear broadcast streams",
      is_enabled: true,
      markets: [],
      updated_at: new Date().toISOString(),
    },
    {
      key: "auth.google_one_tap",
      description: "Display Google One-Tap floating credential chooser for guest visitors",
      is_enabled: true,
      markets: [],
      updated_at: new Date().toISOString(),
    },
  ],
  coupons: [
    {
      id: "cpn_launch50",
      code: "LAUNCH50",
      description: "Special 50% discount on first month subscription",
      discount_type: "percent",
      discount_value: 50,
      max_redemptions: 1000,
      redemptions_count: 14,
      expires_at: "2027-12-31T23:59:59Z",
      is_active: true,
      applicable_plan_ids: [],
    },
    {
      id: "cpn_binodanvip",
      code: "BINODANVIP",
      description: "100% complimentary VIP pass for partner creators",
      discount_type: "percent",
      discount_value: 100,
      max_redemptions: 100,
      redemptions_count: 5,
      expires_at: "2027-12-31T23:59:59Z",
      is_active: true,
      applicable_plan_ids: [],
    },
    {
      id: "cpn_annual25",
      code: "ANNUAL25",
      description: "25% discount off the Annual Premium Super Saver plan",
      discount_type: "percent",
      discount_value: 25,
      max_redemptions: 500,
      redemptions_count: 29,
      expires_at: "2027-12-31T23:59:59Z",
      is_active: true,
      applicable_plan_ids: [],
    },
  ],
  campaigns: [
    {
      id: "cmp_festive",
      name: "Festive Season Super Premiere",
      slug: "festive-special",
      description: "Exclusive new movie premieres and series drops with flat discount",
      status: "active",
      badge_text: "FESTIVE PASS",
      start_date: "2026-10-01T00:00:00Z",
      end_date: "2027-01-15T23:59:59Z",
      coupon_code: "LAUNCH50",
      hero_headline: "Stream 500+ Blockbusters in 4K UHD",
      hero_subhead: "Unlimited movies, series, shorts and live channels.",
      cta_text: "Claim Festive Pass",
    },
    {
      id: "cmp_newyear",
      name: "New Year Annual Pass Promo",
      slug: "new-year-2027",
      description: "Celebrate with 12 months for the price of 8",
      status: "draft",
      badge_text: "NEW YEAR",
      start_date: "2026-12-20T00:00:00Z",
      end_date: "2027-01-31T23:59:59Z",
      coupon_code: "ANNUAL25",
      hero_headline: "Your Entire Entertainment Year Sorted",
      hero_subhead: "Save 25% on our top-tier annual subscription.",
      cta_text: "Get Annual Pass",
    },
  ],
  content_requests: [],
  canned_replies: CANNED_REPLIES,
  help_categories: HELP_CATEGORIES,
  help_articles: HELP_ARTICLES,
  notification_templates: [
    {
      id: "nt_welcome",
      code: "welcome_email",
      name: "Welcome Onboarding Email",
      channel: "email",
      subject: "Welcome to AmarAmi, {{user_name}}!",
      body: "Hi {{user_name}},\n\nWelcome to AmarAmi! Your entertainment universe is now unlocked. Start watching popular movies, exclusive series, live channels, and short videos across all your devices.",
      variables: ["user_name", "app_url"],
      is_active: true,
    },
    {
      id: "nt_receipt",
      code: "payment_receipt",
      name: "Subscription Payment Receipt",
      channel: "email",
      subject: "Your AmarAmi Receipt for {{plan_name}}",
      body: "Dear {{user_name}},\n\nThank you for your payment of {{amount}} for your {{plan_name}} subscription. Your next renewal date is {{renewal_date}}.",
      variables: ["user_name", "plan_name", "amount", "renewal_date", "invoice_id"],
      is_active: true,
    },
    {
      id: "nt_pw_reset",
      code: "password_reset",
      name: "Password Reset Code",
      channel: "email",
      subject: "AmarAmi Security Code: {{otp_code}}",
      body: "Use the verification code {{otp_code}} to reset your password. This code will expire in 15 minutes.",
      variables: ["otp_code", "user_email"],
      is_active: true,
    },
  ],
  broadcasts: [
    {
      id: "bc_001",
      title: "Weekend Blockbuster Premiere Announcement",
      channel: "email",
      target_market: "",
      target_tier: "all",
      status: "sent",
      subject: "Streaming Tonight: New Exclusive Releases!",
      body: "Get ready for a movie marathon this weekend on AmarAmi with 4K UHD streaming.",
      sent_at: "2026-11-10T12:00:00Z",
      recipients_count: 6,
      successful_count: 6,
      failed_count: 0,
    },
  ],
  legal_documents: defaultLegalDocuments(),
  avatars: [
    {
      id: "av_film",
      name: "Cinema Reel",
      url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=160&h=160&fit=crop&crop=face",
      category: "classic",
      is_kids: false,
      is_active: true,
    },
    {
      id: "av_popcorn",
      name: "Popcorn Bowl",
      url: "https://images.unsplash.com/photo-1585647347384-2593bc35786b?w=160&h=160&fit=crop&crop=face",
      category: "classic",
      is_kids: false,
      is_active: true,
    },
    {
      id: "av_tiger",
      name: "Royal Tiger",
      url: "https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=160&h=160&fit=crop&crop=face",
      category: "animals",
      is_kids: false,
      is_active: true,
    },
    {
      id: "av_panda_kids",
      name: "Happy Panda",
      url: "https://images.unsplash.com/photo-1564349683136-77e08dba1ef6?w=160&h=160&fit=crop&crop=face",
      category: "kids",
      is_kids: true,
      is_active: true,
    },
    {
      id: "av_cat_kids",
      name: "Kitten Explorer",
      url: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=160&h=160&fit=crop&crop=face",
      category: "kids",
      is_kids: true,
      is_active: true,
    },
  ],
  data_requests: [],
  dev_mailbox: [],
  integration_events: [],
  audit_log: [
    {
      id: "aud_init",
      actor_email: "admin@AmarAmi.com",
      action: "system.bootstrap",
      module: "system",
      details: "Initialized AmaarAmi platform",
      ip_address: "127.0.0.1",
      created_at: new Date().toISOString(),
    },
  ],
  account_notes: {},
  active_streams: [],
};

class AdminStore {
  constructor() {
    this.data = null;
    this.init();
  }

  init() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, "utf8");
        this.data = JSON.parse(raw);
        // Ensure all collections exist
        for (const [key, value] of Object.entries(DEFAULT_STORE)) {
          if (!this.data[key]) {
            this.data[key] = value;
          }
        }
        const demoReplaced = replaceDemoRows(this.data);
        const legalUpdated = upgradeLegalDocuments(this.data);
        if (demoReplaced || legalUpdated) this.save();
      } else {
        this.data = JSON.parse(JSON.stringify(DEFAULT_STORE));
        this.save();
      }
    } catch (err) {
      // Keep the unreadable file: it may still hold tickets and settings.
      const aside = `${DATA_FILE}.broken-${Date.now()}`;
      fs.renameSync(DATA_FILE, aside);
      console.error(`[AdminStore] The data file could not be read. Kept it as ${aside}, starting from defaults:`, err);
      this.data = JSON.parse(JSON.stringify(DEFAULT_STORE));
      this.save();
    }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      // Write beside the file, then swap: a crash never leaves half a file.
      fs.writeFileSync(`${DATA_FILE}.tmp`, JSON.stringify(this.data, null, 2), "utf8");
      fs.renameSync(`${DATA_FILE}.tmp`, DATA_FILE);
    } catch (err) {
      console.error("[AdminStore] Failed to save admin data file:", err);
    }
  }

  get(collection) {
    return this.data[collection] || [];
  }

  set(collection, items) {
    this.data[collection] = items;
    this.save();
  }

  addAudit(actorEmail, action, moduleName, details) {
    const entry = {
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      actor_email: actorEmail || "admin@AmarAmi.com",
      action,
      module: moduleName,
      details: typeof details === "object" ? JSON.stringify(details) : String(details),
      ip_address: "127.0.0.1",
      created_at: new Date().toISOString(),
    };
    if (!this.data.audit_log) this.data.audit_log = [];
    this.data.audit_log.unshift(entry);
    if (this.data.audit_log.length > 500) this.data.audit_log.pop();
    this.save();
    return entry;
  }
}

export const adminStore = new AdminStore();
