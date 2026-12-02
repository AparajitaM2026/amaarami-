import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";
import { MARKET_SEEDS } from "../../shared/markets.ts";
import { seedCatalogueReference } from "../../shared/catalogue.ts";

/**
 * system_seedDefaults — create the platform's default settings, feature flags,
 * simulator provider records, billing entities, maturity ratings, avatars and
 * draft legal documents. Idempotent: it only ever fills gaps and never
 * overwrites a value an admin has changed.
 *
 * Contract: POST /api/v1/admin/system/seed → { created: { … } }
 * Permission: settings.create
 */

// ===== LOGIC (portable) =====
export const CAPABILITIES = [
  "payments",
  "video",
  "drm",
  "email",
  "sms",
  "whatsapp",
  "push",
  "geo",
  "search",
  "recommendations",
  "analytics_events",
];

export const SETTING_SEEDS = [
  { key: "app.environment", value: "development", value_type: "string", description: "Which environment the app runs in.", is_public: true },
  { key: "app.supported_currencies", value: '["USD","INR","AED"]', value_type: "json", description: "ISO 4217 currencies a market can be priced in.", is_public: true },
  { key: "app.default_language", value: "en", value_type: "string", description: "Language used before a visitor chooses one.", is_public: true },
  { key: "app.supported_languages", value: '["en"]', value_type: "json", description: "Languages the interface ships with.", is_public: true },
  { key: "brand.app_name", value: "Working Title", value_type: "string", description: "Product name shown across the app.", is_public: true },
  { key: "support.email", value: "support@example.com", value_type: "string", description: "Where subscriber messages are answered.", is_public: true },
  { key: "playback.progress_save_interval_sec", value: "15", value_type: "number", description: "How often playback saves progress.", is_public: true },
  { key: "playback.heartbeat_interval_sec", value: "60", value_type: "number", description: "How often the player reports a heartbeat.", is_public: false },
  // TODO(Prompt 8): the subscription's plan replaces max_streams_default.
  { key: "playback.max_streams_default", value: "2", value_type: "number", description: "Concurrent streams allowed per account until plans exist.", is_public: true },
  { key: "playback.session_timeout_sec", value: "180", value_type: "number", description: "Silence after which a playback session stops holding a stream slot.", is_public: true },
  { key: "playback.completed_threshold_pct", value: "90", value_type: "number", description: "Percentage watched that marks a title completed.", is_public: true },
  { key: "playback.token_ttl_sec", value: "300", value_type: "number", description: "Lifetime of a signed playback token.", is_public: false },
  { key: "playback.still_watching_after_episodes", value: "3", value_type: "number", description: "Autoplayed episodes before asking whether anyone is still watching.", is_public: true },
  { key: "profiles.max_per_account", value: "5", value_type: "number", description: "How many profiles one account can hold.", is_public: true },
  { key: "devices.max_per_account", value: "10", value_type: "number", description: "How many devices one account can register.", is_public: false },
  { key: "pin.max_attempts", value: "5", value_type: "number", description: "Wrong PIN attempts before a profile locks.", is_public: false },
  { key: "pin.lock_minutes", value: "15", value_type: "number", description: "How long a locked profile stays locked.", is_public: false },
  { key: "legal.policy_version", value: "2026-11", value_type: "string", description: "The policy version recorded with each consent.", is_public: true },
  { key: "data_requests.due_days", value: "30", value_type: "number", description: "Days allowed to answer a privacy request (to be confirmed with legal counsel).", is_public: false },
  { key: "dev.sample_hls_url", value: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", value_type: "string", description: "Public HLS test stream the video simulator serves for sample assets.", is_public: false },
  { key: "catalogue.assumed_plan_tier", value: "3", value_type: "number", description: "Plan tier used for locking until subscriptions exist (Prompt 8).", is_public: false },
];

/**
 * The home page ships configured, not coded: nine rows in display order. Genre
 * rows resolve their genre by name at seed time, so a renamed genre is skipped
 * rather than linked to nothing.
 */
export const HOMEPAGE_ROW_SEEDS = [
  { name: "Trending Now", row_type: "trending", sort_order: 0 },
  { name: "New on the service", row_type: "new", sort_order: 1 },
  // Seeded inactive: switched on once the release calendar is worth promoting.
  { name: "Coming Soon", row_type: "coming_soon", sort_order: 2, is_active: false },
  { name: "Top 10 Today", row_type: "top10", sort_order: 3 },
  { name: "Drama", row_type: "genre", genre: "Drama", sort_order: 4 },
  { name: "Thrillers", row_type: "genre", genre: "Thriller", sort_order: 5 },
  { name: "Comedy", row_type: "genre", genre: "Comedy", sort_order: 6 },
  { name: "Kids & Family", row_type: "genre", genre: "Kids", is_kids_row: true, sort_order: 7 },
  { name: "Continue Watching", row_type: "continue_watching", sort_order: 8 },
  { name: "My List", row_type: "my_list", sort_order: 9 },
];

/** Seeds the home rows and one banner per published sample title. Idempotent. */
export async function seedHomepage(repo) {
  const genres = await repo.listGenres();
  const genreByName = new Map(genres.map((row) => [row.name, row.id]));
  const existingRows = await repo.listRows();
  let rows = 0;
  let banners = 0;

  for (const seed of HOMEPAGE_ROW_SEEDS) {
    if (existingRows.some((row) => row.name === seed.name)) continue;
    await repo.createRow({
      name: seed.name,
      row_type: seed.row_type,
      source_ref_id: seed.genre ? genreByName.get(seed.genre) ?? "" : "",
      sort_order: seed.sort_order,
      target_markets: [],
      is_kids_row: Boolean(seed.is_kids_row),
      max_items: 20,
      is_active: seed.is_active !== false,
    });
    rows += 1;
  }

  const existingBanners = await repo.listBanners();
  if (!existingBanners.length) {
    const published = await repo.listPublishedTitles(3);
    for (let index = 0; index < published.length; index += 1) {
      await repo.createBanner({
        title_id: published[index].id,
        headline: "",
        subheadline: "",
        cta_label: "",
        cta_action: "play",
        target_markets: [],
        plan_tiers: [],
        is_kids_only: false,
        sort_order: index,
        is_active: true,
      });
      banners += 1;
    }
  }

  return { homepage_rows: rows, banners };
}

export const FLAG_SEEDS = [
  { key: "kids_profiles", is_enabled: true, description: "Kid-safe profiles on the account." },
  { key: "profile_pin", is_enabled: true, description: "PIN lock on a profile." },
  { key: "coupons", is_enabled: true, description: "Redeem a coupon at checkout." },
  { key: "written_reviews", is_enabled: false, description: "Subscribers can write reviews." },
  { key: "phone_otp_login", is_enabled: false, description: "Sign in with a phone one-time code." },
  { key: "social_login", is_enabled: false, description: "Sign in with a social account." },
  { key: "downloads", is_enabled: false, description: "Offline downloads in the app." },
  { key: "pwa_install", is_enabled: false, description: "Install the app to the home screen." },
];

export const BILLING_SEEDS = [
  { legal_name: "OTT Solutions Private Limited", country: "IN", currency: "INR", invoice_prefix: "OTS", next_invoice_no: 1, tax_id: "To be completed", address: "To be completed" },
  { legal_name: "OTT Arabia FZ-LLC", country: "AE", currency: "AED", invoice_prefix: "OTA", next_invoice_no: 1, tax_id: "To be completed", address: "To be completed" },
];

/** Development maturity ladder. The UAE classification is added after compliance review. */
export const MATURITY_SEEDS = [
  { rating_system: "in_ott", code: "U", min_age: 0, description: "Suitable for all ages.", sort_order: 1 },
  { rating_system: "in_ott", code: "U/A 7+", min_age: 7, description: "Suitable for ages 7 and over.", sort_order: 2 },
  { rating_system: "in_ott", code: "U/A 13+", min_age: 13, description: "Suitable for ages 13 and over.", sort_order: 3 },
  { rating_system: "in_ott", code: "U/A 16+", min_age: 16, description: "Suitable for ages 16 and over.", sort_order: 4 },
  { rating_system: "in_ott", code: "A", min_age: 18, description: "Restricted to adults.", sort_order: 5 },
];

const AVATAR_BASE = "https://media.base44.com/images/public/6aec69fdc3f30f56f49fb2a7";

/** Twelve generated abstract avatars — development samples, six kids-safe. */
export const AVATAR_SEEDS = [
  { name: "Orbit", file: "9f5ac6b87_generated_image.png", is_kids_safe: false, sort_order: 1 },
  { name: "Prism", file: "e232fc8ca_generated_image.png", is_kids_safe: false, sort_order: 2 },
  { name: "Ripple", file: "e449c20de_generated_image.png", is_kids_safe: false, sort_order: 3 },
  { name: "Nebula", file: "1dc90f8a4_generated_image.png", is_kids_safe: false, sort_order: 4 },
  { name: "Facet", file: "803293e0a_generated_image.png", is_kids_safe: false, sort_order: 5 },
  { name: "Aurora", file: "a11cd6f95_generated_image.png", is_kids_safe: false, sort_order: 6 },
  { name: "Balloons", file: "d8336bb4a_generated_image.png", is_kids_safe: true, sort_order: 7 },
  { name: "Star", file: "0166d706d_generated_image.png", is_kids_safe: true, sort_order: 8 },
  { name: "Swirl", file: "4ae0c8d88_generated_image.png", is_kids_safe: true, sort_order: 9 },
  { name: "Confetti", file: "c9f286b66_generated_image.png", is_kids_safe: true, sort_order: 10 },
  { name: "Rocket", file: "d6a522dd1_generated_image.png", is_kids_safe: true, sort_order: 11 },
  { name: "Petals", file: "4bf34b996_generated_image.png", is_kids_safe: true, sort_order: 12 },
].map((avatar) => ({
  name: avatar.name,
  image_key: avatar.file,
  image_url: `${AVATAR_BASE}/${avatar.file}`,
  is_kids_safe: avatar.is_kids_safe,
  sort_order: avatar.sort_order,
  is_active: true,
}));

export const LEGAL_DOC_TYPES = ["privacy", "terms", "refund", "grievance", "cookies"];
export const LEGAL_MARKETS = ["GLOBAL", "IN", "AE"];
export const LEGAL_DRAFT_BODY =
  "DRAFT – placeholder text. To be replaced with text approved by legal counsel before launch.";

export function buildProviderSeeds() {
  return CAPABILITIES.map((capability) => ({
    capability,
    provider_name: "simulator",
    mode: "simulated",
    is_enabled: true,
    public_settings: {},
  }));
}

export async function seedDefaults(repo) {
  const created = {
    settings: 0,
    flags: 0,
    providers: 0,
    billing_entities: 0,
    markets: 0,
    maturity_ratings: 0,
    avatars: 0,
    legal_documents: 0,
    homepage_rows: 0,
    banners: 0,
  };

  for (const setting of SETTING_SEEDS) {
    if (await repo.findSetting(setting.key)) continue;
    await repo.createSetting(setting);
    created.settings += 1;
  }

  for (const flag of FLAG_SEEDS) {
    if (await repo.findFlag(flag.key)) continue;
    await repo.createFlag({ ...flag, markets: [] });
    created.flags += 1;
  }

  for (const provider of buildProviderSeeds()) {
    if (await repo.findProvider(provider.capability)) continue;
    await repo.createProvider(provider);
    created.providers += 1;
  }

  for (const entity of BILLING_SEEDS) {
    if (await repo.findBillingEntity(entity.legal_name)) continue;
    await repo.createBillingEntity(entity);
    created.billing_entities += 1;
  }

  for (const market of MARKET_SEEDS) {
    if (await repo.findMarket(market.code)) continue;
    const billing = await repo.findBillingEntity(market.billing_legal_name);
    await repo.createMarket({
      code: market.code,
      name: market.name,
      currency: market.currency,
      billing_entity_id: billing?.id ?? "",
      countries: market.countries,
      is_default: market.is_default,
      is_active: market.is_active,
      sort_order: market.sort_order,
    });
    created.markets += 1;
  }

  for (const rating of MATURITY_SEEDS) {
    if (await repo.findMaturityRating(rating.rating_system, rating.code)) continue;
    await repo.createMaturityRating(rating);
    created.maturity_ratings += 1;
  }

  for (const avatar of AVATAR_SEEDS) {
    if (await repo.findAvatar(avatar.name)) continue;
    await repo.createAvatar(avatar);
    created.avatars += 1;
  }

  const publishedAt = new Date().toISOString();
  for (const docType of LEGAL_DOC_TYPES) {
    for (const market of LEGAL_MARKETS) {
      if (await repo.findLegalDocument(docType, market, "en", "draft-1")) continue;
      await repo.createLegalDocument({
        doc_type: docType,
        market,
        language_code: "en",
        version: "draft-1",
        body: LEGAL_DRAFT_BODY,
        published_at: publishedAt,
      });
      created.legal_documents += 1;
    }
  }

  // Catalogue reference data: languages, genres and tags (P08).
  Object.assign(created, await seedCatalogueReference(repo));

  // Homepage rows and banners (P13).
  Object.assign(created, await seedHomepage(repo));

  return created;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const db = base44.asServiceRole.entities;
  const settings = db.SystemSetting;
  const flags = db.FeatureFlag;
  const providers = db.ProviderConfig;
  const billing = db.BillingEntity;
  const maturity = db.MaturityRating;
  const avatars = db.Avatar;
  const legal = db.LegalDocument;
  const markets = db.Market;
  const auditLog = db.AuditLog;
  const languages = db.Language;
  const genres = db.Genre;
  const tags = db.Tag;
  const homepageRows = db.HomepageRow;
  const banners = db.Banner;
  const titles = db.Title;
  return {
    async listLanguages() {
      return languages.filter({}, "name", 200);
    },
    async createLanguage(data) {
      return languages.create(data);
    },
    async listGenres() {
      return genres.filter({}, "sort_order", 200);
    },
    async createGenre(data) {
      return genres.create(data);
    },
    async listTags() {
      return tags.filter({}, "name", 200);
    },
    async listRows() {
      return homepageRows.filter({}, "sort_order", 200);
    },
    async createRow(data) {
      return homepageRows.create(data);
    },
    async listBanners() {
      return banners.filter({}, "sort_order", 200);
    },
    async createBanner(data) {
      return banners.create(data);
    },
    async listPublishedTitles(limit) {
      return titles.filter({ status: "published" }, "-publish_at", limit);
    },
    async createTag(data) {
      return tags.create(data);
    },
    async findMarket(code) {
      const rows = await markets.filter({ code }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async createMarket(data) {
      return markets.create(data);
    },
    async findSetting(key) {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findFlag(key) {
      const rows = await flags.filter({ key }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findProvider(capability) {
      const rows = await providers.filter({ capability }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findBillingEntity(legalName) {
      const rows = await billing.filter({ legal_name: legalName }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findMaturityRating(ratingSystem, code) {
      const rows = await maturity.filter({ rating_system: ratingSystem, code }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findAvatar(name) {
      const rows = await avatars.filter({ name }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findLegalDocument(docType, market, languageCode, version) {
      const rows = await legal.filter(
        { doc_type: docType, market, language_code: languageCode, version },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
    async createSetting(data) {
      return settings.create(data);
    },
    async createFlag(data) {
      return flags.create(data);
    },
    async createProvider(data) {
      return providers.create(data);
    },
    async createBillingEntity(data) {
      return billing.create(data);
    },
    async createMaturityRating(data) {
      return maturity.create(data);
    },
    async createAvatar(data) {
      return avatars.create(data);
    },
    async createLegalDocument(data) {
      return legal.create(data);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // AUTHZ v1
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "settings", "create");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const repo = createRepository(base44);
    const created = await seedDefaults(repo);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "system.seed_defaults",
      entity_type: "SystemSetting",
      entity_id: "",
      before: null,
      after: created,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: { created } });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the defaults." },
      },
      { status: 500 },
    );
  }
});