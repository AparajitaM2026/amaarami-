import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody } from "../../shared/accounts.ts";
import { nowIso } from "../../shared/billing.ts";
import { SLA_SETTING_KEYS } from "../../shared/support.ts";

/**
 * support_seedDefaults — the help centre's starting content: six categories,
 * ten DRAFT articles, the notification templates, the SLA targets and a few
 * canned replies. Idempotent: anything that already exists is left untouched.
 *
 * Run once after deploying (Super Admin only, or the app owner).
 *
 * Contract: POST /api/v1/admin/support/seed
 */

export const CATEGORIES = [
  { name: "Getting started", slug: "getting-started", icon: "PlayCircle", description: "Your first steps on the service.", sort_order: 1 },
  { name: "Plans & billing", slug: "plans-billing", icon: "CreditCard", description: "Plans, payments, invoices and cancellations.", sort_order: 2 },
  { name: "Watching", slug: "watching", icon: "MonitorPlay", description: "Playback, browsers and video quality.", sort_order: 3 },
  { name: "Profiles & kids", slug: "profiles-kids", icon: "Users", description: "Profiles, PINs and kids viewing.", sort_order: 4 },
  { name: "Account & security", slug: "account-security", icon: "ShieldCheck", description: "Devices, sessions and signing out.", sort_order: 5 },
  { name: "Privacy & data", slug: "privacy-data", icon: "Lock", description: "Your data and your rights.", sort_order: 6 },
];

export const ARTICLES = [
  {
    category: "getting-started",
    title: "How to start watching",
    slug: "how-to-start-watching",
    summary: "Create a profile, find something to watch and press play.",
    keywords: ["start", "begin", "first time", "watch"],
    body: "## Pick a profile\n\nProfiles keep everyone's list and progress separate. Choose yours from the profile screen.\n\n## Find something\n\nBrowse the rows on the home screen, or use search to look for a title, an actor or a genre.\n\n## Press play\n\nPlayback starts in your browser. You can pause, resume, and pick up on another device from where you left off.",
  },
  {
    category: "plans-billing",
    title: "How plans work",
    slug: "how-plans-work",
    summary: "What each plan includes, and when you are billed.",
    keywords: ["plan", "price", "billing", "cycle", "monthly", "annual"],
    body: "## Plan periods\n\nPlans are offered monthly, quarterly, half-yearly and yearly. The price and the billing period are shown before you pay.\n\n## What changes between plans\n\nHigher tiers add more simultaneous streams, more profiles, higher video quality and downloads where available.\n\n## When you are billed\n\nYour first payment is taken at checkout. Each renewal is taken at the start of the next period.",
  },
  {
    category: "plans-billing",
    title: "Changing your plan",
    slug: "changing-your-plan",
    summary: "Upgrade now, or schedule a downgrade for your next renewal.",
    keywords: ["upgrade", "downgrade", "change plan", "switch"],
    body: "## Upgrades\n\nAn upgrade takes effect immediately. We charge the difference for the rest of the current period.\n\n## Downgrades\n\nA downgrade is scheduled for your next renewal, so you keep the features you have paid for until then.\n\n## Where to change it\n\nOpen Account, then Billing, then choose Change plan.",
  },
  {
    category: "plans-billing",
    title: "Cancelling your subscription",
    slug: "cancelling-your-subscription",
    summary: "What happens when you cancel, and how to come back.",
    keywords: ["cancel", "stop", "end subscription"],
    body: "## What happens\n\nYou keep access until the end of the period you have already paid for. After that the account stops renewing and playback is paused.\n\n## Coming back\n\nYou can resubscribe at any time. Your profiles, list and history are kept.\n\n## Where to cancel\n\nOpen Account, then Billing, then Cancel subscription.",
  },
  {
    category: "plans-billing",
    title: "A payment failed — what now?",
    slug: "payment-failed",
    summary: "Retry the payment or update your payment method.",
    keywords: ["failed", "payment", "card", "declined", "retry"],
    body: "## Check your payment method\n\nOpen Account, then Billing, and update the card details if they have expired.\n\n## Retries\n\nWe retry a failed payment a few times before the subscription lapses. Each retry is shown in your billing history.\n\n## Still stuck?\n\nContact support and include the invoice number so we can look at the payment with you.",
  },
  {
    category: "watching",
    title: "Playback troubleshooting",
    slug: "playback-troubleshooting",
    summary: "What to try when a title will not play or keeps buffering.",
    keywords: ["buffering", "error", "playback", "not playing", "stuck"],
    body: "## First steps\n\nReload the page, then try another title. If only one title fails, tell us which one.\n\n## Connection\n\nA stable connection of at least 5 Mbps is recommended for high definition.\n\n## Still failing?\n\nSend us the error code shown on screen through the contact form — it helps us find the exact cause.",
  },
  {
    category: "watching",
    title: "Supported browsers and devices",
    slug: "supported-browsers",
    summary: "Which browsers and devices we support for playback.",
    keywords: ["browser", "device", "support", "compatibility"],
    body: "## Browsers\n\nUse the current version of a major browser. Older versions may not support the video format.\n\n## Devices\n\nPhones, tablets, laptops and smart televisions that support modern video playback work without plugins.\n\n## Data saving\n\nOn a mobile connection, consider a lower video quality to avoid buffering.",
  },
  {
    category: "profiles-kids",
    title: "Creating profiles and setting a PIN",
    slug: "profiles-and-pin",
    summary: "Add up to your plan's profile limit and lock a profile with a PIN.",
    keywords: ["profile", "pin", "add profile", "lock"],
    body: "## Add a profile\n\nOpen Account, then Profiles, and choose Add profile. Your plan sets the maximum number.\n\n## Set a PIN\n\nA four-digit PIN keeps a profile private. After a few wrong attempts the profile is locked for a short time.\n\n## Forgot the PIN?\n\nThe account owner can reset it from the same screen.",
  },
  {
    category: "account-security",
    title: "Devices and screens",
    slug: "devices-and-screens",
    summary: "See where you are signed in and how many streams you can use.",
    keywords: ["device", "screens", "streams", "signed in"],
    body: "## Your devices\n\nOpen Account, then Devices to see every device signed in to the account and when it was last used.\n\n## Streams\n\nYour plan sets how many titles can play at the same time.\n\n## Remove a device\n\nRemove a device you no longer use, and it has to sign in again.",
  },
  {
    category: "privacy-data",
    title: "Requesting your data",
    slug: "requesting-your-data",
    summary: "Ask for a copy of your data, or ask us to delete it.",
    keywords: ["privacy", "data", "export", "delete", "gdpr"],
    body: "## What you can ask for\n\nA copy of your account data, or deletion of your account and its data.\n\n## How to ask\n\nOpen Account, then Privacy, and choose the request type. We confirm when it is complete.\n\n## How long it takes\n\nRequests are handled within the period required by law for your region.",
  },
];

const t = (key, name, subject, emailBody, inappTitle, inappBody, deepLink, transactional = true) => ({
  key,
  name,
  channel_email: true,
  channel_inapp: true,
  email_subject: subject,
  email_body: emailBody,
  inapp_title: inappTitle,
  inapp_body: inappBody,
  deep_link: deepLink,
  is_transactional: transactional,
  is_active: true,
  language: "en",
});

export const TEMPLATES = [
  t("account.welcome", "Welcome", "Welcome, {{customer_name}}", "<p>Hi {{customer_name}},</p><p>Your account is ready. Pick a profile and start watching.</p><p><a href=\"{{action_url}}\">Start watching</a></p>", "Welcome", "Your account is ready. Pick a profile and start watching.", "/"),
  t("subscription.trial_started", "Trial started", "Your trial has started", "<p>Hi {{customer_name}},</p><p>Your free trial on {{plan_name}} is active until {{period_end}}.</p>", "Your trial has started", "{{plan_name}} is free until {{period_end}}.", "/account/billing"),
  t("subscription.trial_ending", "Trial ending", "Your trial ends in 2 days", "<p>Hi {{customer_name}},</p><p>Your {{plan_name}} trial ends on {{period_end}}. Add a payment method to keep watching without a break.</p><p><a href=\"{{action_url}}\">Add a payment method</a></p>", "Your trial ends soon", "Your trial ends on {{period_end}}.", "/account/billing"),
  t("subscription.payment_succeeded", "Payment succeeded", "Your payment of {{amount}} was received", "<p>Hi {{customer_name}},</p><p>We received {{amount}} for {{plan_name}}. Your next billing date is {{period_end}}.</p><p><a href=\"{{action_url}}\">View your invoice</a></p>", "Payment received", "{{amount}} received for {{plan_name}}.", "/account/billing"),
  t("subscription.payment_failed", "Payment failed", "We could not take your payment of {{amount}}", "<p>Hi {{customer_name}},</p><p>We could not take your payment of {{amount}} for {{plan_name}}. Update your payment method to keep your subscription active.</p><p><a href=\"{{action_url}}\">Update payment method</a></p>", "Payment failed", "Update your payment method to keep watching.", "/account/billing"),
  t("subscription.renewal_reminder", "Renewal reminder", "Your plan renews on {{period_end}}", "<p>Hi {{customer_name}},</p><p>Your {{plan_name}} plan renews on {{period_end}} for {{amount}}.</p>", "Renewal coming up", "{{plan_name}} renews on {{period_end}}.", "/account/billing"),
  t("subscription.cancelled", "Subscription cancelled", "Your subscription is cancelled", "<p>Hi {{customer_name}},</p><p>Your subscription is cancelled. You can watch until {{period_end}}.</p>", "Subscription cancelled", "You can watch until {{period_end}}.", "/account/billing"),
  t("subscription.expired", "Subscription expired", "Your subscription has ended", "<p>Hi {{customer_name}},</p><p>Your subscription has ended. Your profiles and list are waiting whenever you come back.</p><p><a href=\"{{action_url}}\">Choose a plan</a></p>", "Subscription ended", "Choose a plan to start watching again.", "/plans"),
  t("subscription.plan_changed", "Plan changed", "You are now on {{plan_name}}", "<p>Hi {{customer_name}},</p><p>Your plan is now {{plan_name}}. The change applies from {{period_end}}.</p>", "Plan changed", "You are now on {{plan_name}}.", "/account/billing"),
  t("account.suspended", "Account suspended", "Your account is suspended", "<p>Hi {{customer_name}},</p><p>Your account is suspended and playback is paused. Contact support if you think this is a mistake.</p><p><a href=\"{{support_url}}\">Contact support</a></p>", "Account suspended", "Playback is paused. Contact support if this is unexpected.", "/help/contact"),
  t("account.reactivated", "Account reactivated", "Your account is active again", "<p>Hi {{customer_name}},</p><p>Your account is active again and playback has resumed.</p>", "Account reactivated", "Playback has resumed.", "/"),
  t("security.new_device_signin", "New device sign-in", "New sign-in on your account", "<p>Hi {{customer_name}},</p><p>A new device signed in to your account. If this was not you, sign out all devices and contact support.</p><p><a href=\"{{action_url}}\">Review your devices</a></p>", "New device sign-in", "A new device signed in to your account.", "/account/devices"),
  t("support.ticket_received", "Ticket received", "We have your request {{ticket_number}}", "<p>Hi {{customer_name}},</p><p>Your request {{ticket_number}} has reached our team. We will reply as soon as we can.</p><p><a href=\"{{action_url}}\">View your request</a></p>", "Request {{ticket_number}} received", "Our team will reply as soon as we can.", "/account/support"),
  t("support.ticket_reply", "Ticket reply", "A reply to your request {{ticket_number}}", "<p>Hi {{customer_name}},</p><p>Our team replied to your request {{ticket_number}}.</p><p><a href=\"{{action_url}}\">Read the reply</a></p>", "New reply on {{ticket_number}}", "Our team replied to your request.", "/account/support"),
  t("content.reminder_released", "Reminder released", "{{title_name}} is now available", "<p>Hi {{customer_name}},</p><p>{{title_name}} is now available to watch.</p><p><a href=\"{{action_url}}\">Watch now</a></p>", "Now available", "{{title_name}} is ready to watch.", "/new", false),
  t("content.request_added", "Requested title added", "{{title_name}} is now on the service", "<p>Hi {{customer_name}},</p><p>You asked for {{title_name}} — it is now available.</p><p><a href=\"{{action_url}}\">Watch now</a></p>", "You asked for this", "{{title_name}} is now available.", "/new", false),
];

const CANNED = [
  { title: "Payment method update", category: "billing", body: "Hi {{customer_name}},\n\nThanks for reaching out about {{ticket_number}}. You can update your payment method under Account → Billing. If the card keeps failing, reply here and we will look at the payment with you." },
  { title: "Playback basics", category: "playback", body: "Hi {{customer_name}},\n\nThanks for the details on {{ticket_number}}. Please reload the page, try another title, and confirm your connection is stable. If it still fails, send us the error code shown on screen." },
  { title: "Closing the request", category: "other", body: "Hi {{customer_name}},\n\nWe have not heard back on {{ticket_number}}, so we are closing it for now. Reply to this request within 7 days to reopen it, or start a new one at {{help_url}}." },
  { title: "Account and profiles", category: "account", body: "Hi {{customer_name}},\n\nThanks for contacting us about {{ticket_number}}. Profiles, PINs and playback languages are managed under Account → Profiles. Tell us which profile shows the problem and we will check it with you." },
  { title: "Refund eligibility", category: "billing", body: "Hi {{customer_name}},\n\nWe have received {{ticket_number}} about a charge. Our policy covers accidental duplicate charges and playback failures we could not fix. Reply with the invoice number and the date of the payment and we will review it." },
];

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (user && user.role !== "admin") throw forbidden("Admins only.");
    await readBody(req);
    const db = base44.asServiceRole.entities;
    const created = { categories: 0, articles: 0, templates: 0, settings: 0, canned: 0 };
    const now = nowIso();

    const categoryIdBySlug = {};
    const existingCategories = await db.HelpCategory.list("sort_order", 100);
    for (const definition of CATEGORIES) {
      const found = existingCategories.find((row) => row.slug === definition.slug);
      if (found) {
        categoryIdBySlug[definition.slug] = found.id;
        continue;
      }
      const row = await db.HelpCategory.create(definition);
      categoryIdBySlug[definition.slug] = row.id;
      created.categories += 1;
    }

    const existingArticles = await db.HelpArticle.list("sort_order", 500);
    for (const article of ARTICLES) {
      if (existingArticles.some((row) => row.slug === article.slug)) continue;
      await db.HelpArticle.create({
        category_id: categoryIdBySlug[article.category],
        title: article.title,
        slug: article.slug,
        summary: article.summary,
        body: article.body,
        keywords: article.keywords,
        status: "draft",
        sort_order: ARTICLES.indexOf(article) + 1,
        helpful_yes: 0,
        helpful_no: 0,
      });
      created.articles += 1;
    }

    const existingTemplates = await db.NotificationTemplate.list("name", 200);
    for (const template of TEMPLATES) {
      if (existingTemplates.some((row) => row.key === template.key)) continue;
      await db.NotificationTemplate.create(template);
      created.templates += 1;
    }

    const existingSettings = await db.SystemSetting.list("key", 500);
    const slaRows = [
      [SLA_SETTING_KEYS.urgent, "2"],
      [SLA_SETTING_KEYS.high, "8"],
      [SLA_SETTING_KEYS.normal, "24"],
      [SLA_SETTING_KEYS.low, "48"],
    ];
    for (const [key, value] of slaRows) {
      if (existingSettings.some((row) => row.key === key)) continue;
      await db.SystemSetting.create({
        key,
        value,
        value_type: "number",
        description: "First-response target in hours for this ticket priority.",
        is_public: false,
      });
      created.settings += 1;
    }

    const existingCanned = await db.CannedReply.list("title", 200);
    for (const reply of CANNED) {
      if (existingCanned.some((row) => row.title === reply.title)) continue;
      await db.CannedReply.create({ ...reply, is_active: true });
      created.canned += 1;
    }

    return Response.json({ ok: true, data: { created, ran_at: now } });
  } catch (error) {
    return failureResponse(error);
  }
});