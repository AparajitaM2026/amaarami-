import fs from "fs";
import path from "path";
import crypto from "crypto";

const DATA_FILE = path.resolve(process.cwd(), "data", "admin_store.json");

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
      description: "Full operational control across all SVOD subsystems",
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
  content_requests: [
    {
      id: "cr_001",
      title: "Sonar Kella 4K Restored",
      requested_type: "movie",
      year: 1974,
      notes: "Satyajit Ray's iconic Feluda classic in remastered 4K UHD.",
      votes_count: 48,
      status: "under_review",
      linked_title_id: null,
      created_at: "2026-10-20T10:15:00Z",
    },
    {
      id: "cr_002",
      title: "Hirak Rajar Deshe",
      requested_type: "movie",
      year: 1980,
      notes: "Please add high quality audio and English subtitles.",
      votes_count: 36,
      status: "acquired",
      linked_title_id: null,
      created_at: "2026-10-22T14:30:00Z",
    },
    {
      id: "cr_003",
      title: "Feluda: Gangtokey Gondogol",
      requested_type: "series",
      year: 2024,
      notes: "The latest web-series adaptation with modern cinematic visuals.",
      votes_count: 29,
      status: "pending",
      linked_title_id: null,
      created_at: "2026-11-01T09:00:00Z",
    },
  ],
  canned_replies: [
    {
      id: "cr_greet",
      shortcut: "hello",
      title: "Friendly Greeting",
      body: "Hello {{subscriber_name}},\n\nThank you for reaching out to AmarAmi Customer Support! I would be delighted to assist you today.",
      category: "general",
      is_active: true,
    },
    {
      id: "cr_troubleshoot",
      shortcut: "buffer",
      title: "Streaming & Buffering Troubleshooting",
      body: "Hello {{subscriber_name}},\n\nIf you are experiencing buffering or video playback interruption, please try the following steps:\n1. Restart your browser or app\n2. Clear browser cache and cookies\n3. Verify that your connection is at least 15 Mbps for Full HD or 25 Mbps for 4K UHD\n4. Disable any VPN or proxy services\n\nPlease let us know if the issue persists!",
      category: "playback",
      is_active: true,
    },
    {
      id: "cr_refund",
      shortcut: "refund",
      title: "Refund Policy Explanation",
      body: "Hello {{subscriber_name}},\n\nWe have reviewed your request. Per our refund policy, transactions within 7 days with minimal streaming consumption qualify for a full reversal. Our finance team will process this to your original payment method in 3–5 business days.",
      category: "billing",
      is_active: true,
    },
  ],
  help_categories: [
    {
      id: "hc_getting_started",
      slug: "getting-started",
      name: "Getting Started",
      description: "Creating accounts, logging in, and setting up profiles",
      sort_order: 1,
      is_published: true,
    },
    {
      id: "hc_billing",
      slug: "billing-and-subscriptions",
      name: "Billing & Subscriptions",
      description: "Plans, payments, coupons, invoices and refunds",
      sort_order: 2,
      is_published: true,
    },
    {
      id: "hc_streaming",
      slug: "watching-and-devices",
      name: "Watching & Devices",
      description: "Supported devices, video quality, audio and subtitles",
      sort_order: 3,
      is_published: true,
    },
  ],
  help_articles: [
    {
      id: "ha_devices",
      category_id: "hc_streaming",
      slug: "supported-devices",
      title: "Supported Devices and Smart TVs",
      summary: "Overview of all web browsers, phones, tablets and Smart TVs supported by AmarAmi.",
      body: "AmarAmi supports streaming across modern web browsers (Chrome, Edge, Firefox, Safari), Android & iOS mobile devices, Android TV, Google TV, Apple TV, Amazon Fire TV Stick, Samsung Tizen OS, and LG webOS Smart TVs.",
      keywords: ["smart tv", "samsung", "lg", "android tv", "devices", "chromecast"],
      helpful_votes: 124,
      is_published: true,
      updated_at: new Date().toISOString(),
    },
    {
      id: "ha_billing",
      category_id: "hc_billing",
      slug: "manage-subscription",
      title: "How to manage, cancel or change your plan",
      summary: "Step-by-step instructions for upgrading or cancelling your subscription.",
      body: "You can change or cancel your subscription anytime by navigating to Account > Subscription. Your access remains active until the end of your current billing period.",
      keywords: ["cancel", "upgrade", "billing", "renew", "change plan"],
      helpful_votes: 89,
      is_published: true,
      updated_at: new Date().toISOString(),
    },
    {
      id: "ha_audio_subs",
      category_id: "hc_streaming",
      slug: "switch-audio-and-subtitles",
      title: "Changing audio languages and subtitles",
      summary: "How to toggle Bengali, Hindi, and English audio or subtitle tracks in the player.",
      body: "While watching any movie or episode, click the Subtitles & Audio icon in the bottom player bar to switch tracks instantly without pausing playback.",
      keywords: ["subtitles", "audio", "bengali", "english", "captions"],
      helpful_votes: 62,
      is_published: true,
      updated_at: new Date().toISOString(),
    },
  ],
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
  legal_documents: [
    {
      id: "leg_tos",
      doc_type: "terms_of_service",
      market: "IN",
      language_code: "en",
      version: "2.1",
      title: "Terms of Service",
      body: "Welcome to AmarAmi. By accessing or using our streaming service, you agree to be bound by these Terms of Service. All content provided is protected by international copyright laws and is licensed solely for personal, non-commercial viewing.",
      published_at: "2026-01-01T00:00:00Z",
      is_published: true,
    },
    {
      id: "leg_privacy",
      doc_type: "privacy_policy",
      market: "IN",
      language_code: "en",
      version: "2.0",
      title: "Privacy Policy",
      body: "At AmarAmi, we take your privacy seriously. We collect minimal telemetry required to provide smooth video playback, personalized watchlists, and secure subscription billing. We never sell your personal data to third parties.",
      published_at: "2026-01-01T00:00:00Z",
      is_published: true,
    },
    {
      id: "leg_refund",
      doc_type: "refund_policy",
      market: "IN",
      language_code: "en",
      version: "1.1",
      title: "Refund and Cancellation Policy",
      body: "Subscriptions can be cancelled anytime with immediate effect or at billing cycle completion. Refund requests submitted within 7 days of initial charge are eligible for review.",
      published_at: "2026-01-01T00:00:00Z",
      is_published: true,
    },
  ],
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
  data_requests: [
    {
      id: "dr_001",
      account_id: "acc_demo",
      user_email: "himanshikalra2004@gmail.com",
      request_type: "access",
      details: "Request copy of all watch history and billing invoices.",
      status: "completed",
      handled_by: "Super Admin",
      note: "Export generated and delivered via secure email.",
      created_at: "2026-11-05T09:00:00Z",
      completed_at: "2026-11-06T11:00:00Z",
    },
  ],
  dev_mailbox: [],
  integration_events: [
    {
      id: "evt_001",
      provider: "razorpay",
      event_type: "payment.captured",
      capability: "billing",
      external_id: "pay_Q1w2E3r4T5y6",
      processing_status: "processed",
      payload: { id: "pay_Q1w2E3r4T5y6", amount: 19900, currency: "INR", status: "captured" },
      created_at: "2026-11-13T10:00:00Z",
    },
    {
      id: "evt_002",
      provider: "cloudflare_r2",
      event_type: "stream.ready",
      capability: "video_encoding",
      external_id: "enc_998877",
      processing_status: "processed",
      payload: { asset_id: "va_feluda_ep1", status: "ready", duration: 3240 },
      created_at: "2026-11-14T08:15:00Z",
    },
  ],
  audit_log: [
    {
      id: "aud_init",
      actor_email: "admin@AmarAmi.com",
      action: "system.bootstrap",
      module: "system",
      details: "Initialized AmarAmi SVOD enterprise platform",
      ip_address: "127.0.0.1",
      created_at: new Date().toISOString(),
    },
  ],
  account_notes: {},
  active_streams: [
    {
      id: "stream_001",
      account_id: "default",
      profile_name: "Default Profile",
      device_name: "Chrome Windows PC",
      title_name: "Feluda: Episode 1",
      country: "IN",
      started_at: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      last_heartbeat_at: new Date().toISOString(),
    },
  ],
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
      } else {
        this.data = JSON.parse(JSON.stringify(DEFAULT_STORE));
        this.save();
      }
    } catch (err) {
      console.error("[AdminStore] Error reading admin data file, resetting to defaults:", err);
      this.data = JSON.parse(JSON.stringify(DEFAULT_STORE));
      this.save();
    }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2), "utf8");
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
