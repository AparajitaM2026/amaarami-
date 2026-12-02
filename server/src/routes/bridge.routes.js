import { prisma } from "../lib/prisma.js";
import fs from "fs";
import { adminStore } from "../lib/adminStore.js";
import { handleAdminFeatureInvoke } from "./admin_features.routes.js";

const ALL_MODULES = [
  "dashboard",
  "titles",
  "series",
  "collections",
  "people",
  "genres_tags",
  "video_assets",
  "rights",
  "publishing",
  "live_channels",
  "shorts",
  "help_articles",
  "content_requests",
  "homepage_rows",
  "banners",
  "subscribers",
  "profiles_devices",
  "support_tickets",
  "canned_replies",
  "data_requests",
  "plans",
  "subscriptions",
  "transactions",
  "invoices",
  "refunds",
  "coupons",
  "campaigns",
  "notifications",
  "templates",
  "analytics",
  "reports",
  "exports",
  "staff_roles",
  "translations",
  "settings",
  "feature_flags",
  "providers",
  "integration_events",
  "audit_log",
  "dev_mailbox",
];

const fullPermissions = {};
for (const mod of ALL_MODULES) {
  fullPermissions[mod] = [
    "view",
    "create",
    "edit",
    "delete",
    "publish",
    "export",
    "cancel",
    "refund",
    "reorder",
    "assign",
  ];
}

const TITLE_MEDIA_EXTRAS = {
  // Alo (BN-MOV-0002)
  "08b8329a-fe93-48c1-83c7-36629914183d": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/artwork/BN-MOV-0002_LOGO_bn.png",
  },
  // Abak Biye (BN-MOV-0001)
  "bba63f3b-b9d1-48c9-a14c-312a939cc509": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0001/artwork/BN-MOV-0001_LOGO_bn.png",
  },
  // Anutapta (BN-MOV-0005)
  "1d84278e-eecd-4188-995d-b12c1446c30f": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0005/artwork/BN-MOV-0005_LOGO_bn.png",
  },
  // Alokkhi (BN-MOV-0003)
  "aee993cc-a789-4918-869a-4aa3a15e400b": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0003/artwork/Alokkhi_Poster.jpg",
  },
  // Alpo Premer Galpo (BN-MOV-0004)
  "514a4924-5666-4ba6-9bd9-5e1368802b9d": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0004/artwork/BN-MOV-0004_LOGO_bn.png",
  },
  // Ardhonari (BN-MOV-0006)
  "f89f5949-e82a-4b7b-bbf9-a7aa89e392a3": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0006/trailer/BN-MOV-0006_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0006/artwork/BN-MOV-0006_LOGO_bn.png",
  },
  // Atithi (BN-MOV-0007)
  "be8816b7-f6cf-4cf9-b17b-d8a2f5d29c62": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0007/trailer/BN-MOV-0007_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0007/artwork/BN-MOV-0007_LOGO_bn.png",
  },
  // Beti (BN-MOV-0008)
  "84756436-f056-4cd3-a534-5728fc6ef3fd": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0008/trailer/BN-MOV-0008_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0008/artwork/BN-MOV-0008_LOGO_bn.png",
  },
  // Bhagyer Porihas (BN-MOV-0009)
  "ce6d338c-0abc-4abb-b8e8-e888ccf96076": {
    trailer_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0009/trailer/BN-MOV-0009_TRL_bn.mp4",
    logo_url: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0009/artwork/BN-MOV-0009_LOGO_bn.png",
  },
};


const TITLE_CREDITS_DATA = {
  // Alo (BN-MOV-0002)
  "08b8329a-fe93-48c1-83c7-36629914183d": {
    directors: ["Tarun Majumdar"],
    writers: ["Tarun Majumdar", "Bibhutibhushan Bandyopadhyay"],
    producers: ["Nishani Production"],
    cast: [
      { id: "c_alo_1", name: "Rituparna Sengupta", character: "Alo", role: "lead" },
      { id: "c_alo_2", name: "Parambrata Chattopadhyay", character: "Subho", role: "lead" },
      { id: "c_alo_3", name: "Soumitra Chatterjee", character: "Mastermoshai", role: "supporting" },
      { id: "c_alo_4", name: "Abhishek Chatterjee", character: "Bikas", role: "supporting" },
      { id: "c_alo_5", name: "Kunol Mitra", character: "Doctor Babu", role: "supporting" }
    ],
  },
  // Abak Biye (BN-MOV-0001)
  "bba63f3b-b9d1-48c9-a14c-312a939cc509": {
    directors: ["Abhijit Roy"],
    writers: ["Abhijit Roy"],
    producers: ["Abhijit Roy Films"],
    cast: [
      { id: "c_abak_1", name: "Abhijit Roy", character: "Arjun", role: "lead" },
      { id: "c_abak_2", name: "Payel Sarkar", character: "Tithi", role: "lead" },
      { id: "c_abak_3", name: "Kharaj Mukherjee", character: "Gour Babu", role: "supporting" },
      { id: "c_abak_4", name: "Biswanath Basu", character: "Bikash", role: "supporting" }
    ],
  },
  // Anutapta (BN-MOV-0005)
  "1d84278e-eecd-4188-995d-b12c1446c30f": {
    directors: ["Prabhat Roy"],
    writers: ["Prabhat Roy", "Suchitra Bhattacharya"],
    producers: ["MX Bengal Motion Pictures"],
    cast: [
      { id: "c_anu_1", name: "Soumitra Chatterjee", character: "Shankar Chowdhury", role: "lead" },
      { id: "c_anu_2", name: "Lily Chakravarty", character: "Aparna", role: "lead" },
      { id: "c_anu_3", name: "Debashree Roy", character: "Koli", role: "lead" },
      { id: "c_anu_4", name: "Prasenjit Chatterjee", character: "Rohan", role: "supporting" }
    ],
  },
  // Alokkhi (BN-MOV-0003)
  "aee993cc-a789-4918-869a-4aa3a15e400b": {
    directors: ["Subrata Sen"],
    writers: ["Subrata Sen"],
    producers: ["Bengal Stream Media"],
    cast: [
      { id: "c_alok_1", name: "Rituparna Sengupta", character: "Lakkhikanta", role: "lead" },
      { id: "c_alok_2", name: "Victor Banerjee", character: "Dr. Sen", role: "lead" },
      { id: "c_alok_3", name: "Indrani Haldar", character: "Malini", role: "supporting" },
      { id: "c_alok_4", name: "Rajatava Dutta", character: "Inspector Das", role: "supporting" }
    ],
  },
  // Alpo Premer Galpo (BN-MOV-0004)
  "514a4924-5666-4ba6-9bd9-5e1368802b9d": {
    directors: ["Arindam Sil"],
    writers: ["Padmanabha Dasgupta"],
    producers: ["Camellia Productions"],
    cast: [
      { id: "c_alpo_1", name: "Anirban Bhattacharya", character: "Ayan", role: "lead" },
      { id: "c_alpo_2", name: "Ishaa Saha", character: "Pooja", role: "lead" },
      { id: "c_alpo_3", name: "Sauraseni Maitra", character: "Rhea", role: "supporting" },
      { id: "c_alpo_4", name: "Ambarish Bhattacharya", character: "Joy", role: "supporting" }
    ],
  },
  // Ardhonari (BN-MOV-0006)
  "f89f5949-e82a-4b7b-bbf9-a7aa89e392a3": {
    directors: ["Arijit Aari"],
    writers: ["Arijeet"],
    producers: ["RK Film Entertainment"],
    cast: [
      { id: "c_ard_1", name: "Ankit Singh", character: "Maya", role: "lead" },
      { id: "c_ard_2", name: "Subrata Sardar", character: "Babu", role: "supporting" },
      { id: "c_ard_3", name: "Nisha Mondal", character: "Sita", role: "supporting" },
      { id: "c_ard_4", name: "Prithwijeet Seth", character: "Rohan", role: "supporting" },
    ],
  },
  // Atithi (BN-MOV-0007)
  "be8816b7-f6cf-4cf9-b17b-d8a2f5d29c62": {
    directors: ["R.D. Ranajit"],
    writers: ["R.D. Ranajit"],
    producers: ["Subir Ghosh"],
    cast: [
      { id: "c_ati_1", name: "Anindita", character: "Bouma", role: "lead" },
      { id: "c_ati_2", name: "Dibyendu", character: "Khoka (Son)", role: "lead" },
      { id: "c_ati_3", name: "Tapan Majumdar", character: "Father", role: "lead" },
      { id: "c_ati_4", name: "Master Adhyayan", character: "Child", role: "supporting" },
    ],
  },
  // Beti (BN-MOV-0008)
  "84756436-f056-4cd3-a534-5728fc6ef3fd": {
    directors: ["Arijit Aari"],
    writers: ["Arijeet"],
    producers: ["Dali Sharma (Pakhi)"],
    cast: [
      { id: "c_bet_1", name: "Nishani Sharma", character: "Rozina", role: "lead" },
      { id: "c_bet_2", name: "Pranab Kumar", character: "Father", role: "lead" },
      { id: "c_bet_3", name: "Priyanka", character: "Mother", role: "supporting" },
      { id: "c_bet_4", name: "Prithwijeet Seth", character: "Supervisor", role: "supporting" },
      { id: "c_bet_5", name: "Jaydeb Sharma", character: "Doctor", role: "supporting" },
    ],
  },
  // Bhagyer Porihas (BN-MOV-0009)
  "ce6d338c-0abc-4abb-b8e8-e888ccf96076": {
    directors: ["Santanu Banerjee"],
    writers: ["Santanu Banerjee"],
    producers: ["Tanmoy Mondal"],
    cast: [
      { id: "c_bhag_1", name: "Suman", character: "Actor (Lead)", role: "lead" },
      { id: "c_bhag_2", name: "Tanmoy Mondal", character: "Director", role: "lead" },
      { id: "c_bhag_3", name: "Antara", character: "Girlfriend", role: "supporting" },
      { id: "c_bhag_4", name: "Raju", character: "Landlord", role: "supporting" },
    ],
  },
};

const activePlaybackSessions = new Map();

export async function bridgeRoutes(fastify, options) {
  async function handleFunctionInvoke(request, reply) {
    const { functionName } = request.params;
    const payload = request.body || {};

    console.log(`[Bridge Invoke] ${functionName}`, payload);

    try {
      const adminHandled = await handleAdminFeatureInvoke(functionName, payload, request, reply);
      if (adminHandled !== null) {
        return;
      }

      switch (functionName) {
        case "authz_getMyAccess": {
          return reply.send({
            ok: true,
            data: {
              is_staff: true,
              is_super_admin: true,
              roles: ["super_admin"],
              permissions: fullPermissions,
            },
          });
        }

        case "featureFlags_listMine": {
          return reply.send({ ok: true, data: { flags: {} } });
        }

        case "account_getMine": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: { account: true },
            });
          }
          return reply.send({
            ok: true,
            data: {
              account: user?.account || { id: "acc_demo", status: "active", country: "IN", currency: "INR" },
              billing_entity_name: "AmarAmi India",
              market: "IN",
              member_since: user?.created_at || new Date(),
            },
          });
        }

        case "profiles_listMine": {
          let profiles = [];
          if (request.user) {
            const user = await prisma.user.findUnique({
              where: { id: request.user.id },
            });
            if (user?.account_id) {
              profiles = await prisma.profile.findMany({
                where: { account_id: user.account_id, is_archived: false },
                orderBy: { is_primary: "desc" },
              });
            }
          }
          return reply.send({
            ok: true,
            data: {
              items: profiles,
              total: profiles.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "account_bootstrap": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: { account: { include: { profiles: true } } },
            });
          }
          return reply.send({
            ok: true,
            data: {
              account: user?.account || {},
              profiles: user?.account?.profiles || [],
            },
          });
        }

        case "devices_registerCurrent": {
          return reply.send({
            ok: true,
            data: {
              id: `device_${Date.now()}`,
              status: "active",
            },
          });
        }

        case "system_health": {
          return reply.send({
            ok: true,
            data: {
              status: "healthy",
              server_time: new Date().toISOString(),
              environment: "development",
            },
          });
        }

        case "settings_getPublic": {
          const isProd = process.env.NODE_ENV === "production";
          const settings = await prisma.systemSetting.findMany({ where: { is_public: true } });
          const map = {
            environment: isProd ? "production" : "development",
            "app.environment": isProd ? "production" : "development",
            brand_name: "Working Title",
            default_country: "IN",
          };
          for (const s of settings) map[s.key] = s.value;
          return reply.send({ ok: true, data: map });
        }

        case "dashboard_summary": {
          const userCount = await prisma.user.count({ where: { user_type: "subscriber" } });
          const liveCount = await prisma.liveChannel.count({ where: { is_active: true } });
          const activeSubs = await prisma.subscription.count({ where: { status: "active" } });
          const playsCount = await prisma.playbackProgress.count();

          return reply.send({
            ok: true,
            data: {
              range: { from: "2026-10-13", to: "2026-11-12" },
              include_simulated: false,
              market_code: "",
              has_snapshots: false,
              kpis: {
                active_subs: activeSubs,
                trials: 0,
                new_subs: userCount,
                churned: 0,
                churn_rate: 0,
                mrr: [{ currency: "INR", value: 0 }],
                revenue: [{ currency: "INR", value: 0 }],
                plays_today: playsCount,
                watch_hours_7: 0,
              },
              series: {
                active: [],
                new_subs: [],
                churned: [],
              },
              revenue_by_market: [],
              top_titles: [],
              alerts: {
                past_due: 0,
                grace: 0,
                licences_expiring: 0,
                unlicensed_published: 0,
                failed_events: 0,
                data_requests_due: 0,
              },
              live: {
                channels_active: liveCount,
                streams_healthy: liveCount,
              },
            },
          });
        }

        case "titles_list": {
          const { type } = payload;
          const titles = await prisma.title.findMany({
            where: type ? { type } : undefined,
            include: {
              localizations: true,
              genres: { include: { genre: true } },
              seasons: { include: { episodes: true } },
            },
            orderBy: { created_at: "desc" },
          });

          const items = titles.map((t) => ({
            id: t.id,
            type: t.type,
            slug: t.slug,
            original_title: t.original_title,
            release_year: t.release_year,
            runtime_min: t.runtime_min,
            status: t.status,
            maturity_rating_id: t.maturity_rating_id,
            poster_url: t.poster_artwork_url,
            hero_url: t.hero_artwork_url,
            localizations: t.localizations,
            genres: t.genres.map((g) => g.genre),
            seasons_count: t.seasons.length,
            created_at: t.created_at,
          }));

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "title_get": {
          const { id } = payload;
          const title = await prisma.title.findUnique({
            where: { id },
            include: {
              localizations: true,
              genres: { include: { genre: true } },
              seasons: { include: { episodes: true } },
            },
          });
          if (!title) {
            return reply.status(404).send({ ok: false, error: { message: "Title not found" } });
          }

          const currentStatus = title.status || "draft";
          const statusTransitionsMap = {
            draft: [
              { to_status: "in_review", action: "edit" },
              { to_status: "published", action: "publish" },
              { to_status: "archived", action: "delete" },
            ],
            in_review: [
              { to_status: "approved", action: "approve" },
              { to_status: "published", action: "publish" },
              { to_status: "draft", action: "edit", requires_comment: true, is_reject: true },
              { to_status: "archived", action: "delete" },
            ],
            approved: [
              { to_status: "published", action: "publish" },
              { to_status: "scheduled", action: "publish" },
              { to_status: "draft", action: "edit" },
              { to_status: "archived", action: "delete" },
            ],
            scheduled: [
              { to_status: "published", action: "publish" },
              { to_status: "draft", action: "edit" },
            ],
            published: [
              { to_status: "draft", action: "edit" },
              { to_status: "archived", action: "delete" },
            ],
            archived: [
              { to_status: "draft", action: "edit" },
            ],
          };

          const transitions = statusTransitionsMap[currentStatus] || statusTransitionsMap.draft;
          const readiness = [
            { stage: "review", key: "metadata", ok: true },
            { stage: "publish", key: "artwork", ok: true },
            { stage: "publish", key: "video", ok: true },
          ];

          const history = [
            {
              id: `hist_${title.id}_1`,
              from_status: null,
              to_status: currentStatus,
              comment: "Title status recorded in catalogue",
              created_at: title.updated_at || title.created_at,
              actor_email: "admin@binodanplus.com",
            },
          ];

          return reply.send({
            ok: true,
            data: {
              ...title,
              type_module: title.type === "series" ? "series" : "titles",
              transitions,
              readiness,
              history,
              credits: adminStore.data?.title_credits?.[title.id] || [],
            },
          });
        }

        case "title_create": {
          const {
            type = "movie",
            original_title,
            slug,
            release_year,
            runtime_min,
            maturity_rating_id,
          } = payload;
          const cleanSlug =
            slug ||
            (original_title || "untitled")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "");
          const created = await prisma.title.create({
            data: {
              type,
              original_title: original_title || "Untitled",
              slug: cleanSlug,
              release_year: release_year ? parseInt(release_year, 10) : new Date().getFullYear(),
              runtime_min: runtime_min ? parseInt(runtime_min, 10) : null,
              maturity_rating_id: maturity_rating_id || null,
              status: "draft",
            },
            include: { localizations: true, genres: true, seasons: true },
          });
          adminStore.addAudit(request.user?.email, "catalogue.title.create", "Catalogue", {
            title_id: created.id,
            title: created.original_title,
          });
          return reply.send({ ok: true, data: created });
        }

        case "title_update": {
          const {
            id,
            original_title,
            slug,
            release_year,
            runtime_min,
            maturity_rating_id,
            status,
            poster_artwork_url,
            hero_artwork_url,
            thumbnail_artwork_url,
            video_asset_id,
          } = payload;
          const updated = await prisma.title.update({
            where: { id },
            data: {
              ...(original_title ? { original_title } : {}),
              ...(slug ? { slug } : {}),
              ...(release_year !== undefined
                ? { release_year: release_year ? parseInt(release_year, 10) : null }
                : {}),
              ...(runtime_min !== undefined
                ? { runtime_min: runtime_min ? parseInt(runtime_min, 10) : null }
                : {}),
              ...(maturity_rating_id !== undefined ? { maturity_rating_id } : {}),
              ...(status ? { status } : {}),
              ...(poster_artwork_url !== undefined ? { poster_artwork_url } : {}),
              ...(hero_artwork_url !== undefined ? { hero_artwork_url } : {}),
              ...(thumbnail_artwork_url !== undefined ? { thumbnail_artwork_url } : {}),
              ...(video_asset_id !== undefined ? { video_asset_id } : {}),
            },
            include: {
              localizations: true,
              genres: { include: { genre: true } },
              seasons: true,
            },
          });
          return reply.send({ ok: true, data: updated });
        }

        case "title_delete": {
          const { id } = payload;
          await prisma.title.delete({ where: { id } });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "title_changeStatus": {
          const { id, to_status } = payload;
          const updated = await prisma.title.update({
            where: { id },
            data: { status: to_status },
          });
          adminStore.addAudit(request.user?.email, `catalogue.title.${String(to_status).toLowerCase()}`, "Publishing", {
            title_id: id,
            status: to_status,
          });
          return reply.send({ ok: true, data: updated });
        }

        case "titles_bulkChangeStatus": {
          const { ids = [], to_status } = payload;
          await prisma.title.updateMany({
            where: { id: { in: ids } },
            data: { status: to_status },
          });
          return reply.send({ ok: true, data: { success: true, count: ids.length } });
        }

        case "title_upsertLocalization": {
          const {
            title_id,
            language_code = "en",
            title,
            synopsis,
            synopsis_short,
            synopsis_long,
          } = payload;
          const shortText = synopsis_short || synopsis || null;
          const longText = synopsis_long || synopsis || null;
          const existing = await prisma.titleLocalization.findFirst({
            where: { title_id, language_code },
          });
          let loc;
          if (existing) {
            loc = await prisma.titleLocalization.update({
              where: { id: existing.id },
              data: {
                title,
                synopsis_short: shortText,
                synopsis_long: longText,
              },
            });
          } else {
            loc = await prisma.titleLocalization.create({
              data: {
                title_id,
                language_code,
                title,
                synopsis_short: shortText,
                synopsis_long: longText,
              },
            });
          }
          return reply.send({ ok: true, data: loc });
        }

        case "title_setGenres": {
          const { id, genres = [] } = payload;
          await prisma.titleGenre.deleteMany({ where: { title_id: id } });
          for (const g of genres) {
            const genreId = typeof g === "string" ? g : g.id || g.genre_id;
            if (genreId) {
              await prisma.titleGenre
                .create({
                  data: { title_id: id, genre_id: genreId },
                })
                .catch(() => null);
            }
          }
          const updated = await prisma.title.findUnique({
            where: { id },
            include: { genres: { include: { genre: true } } },
          });
          return reply.send({ ok: true, data: updated });
        }

        case "title_setTags": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "title_setCredits": {
          const { id, title_id, credits = [] } = payload;
          const targetId = id || title_id;
          if (targetId) {
            if (!adminStore.data.title_credits) adminStore.data.title_credits = {};
            adminStore.data.title_credits[targetId] = credits;
            adminStore.save();
          }
          return reply.send({ ok: true, data: { success: true, count: credits.length } });
        }

        case "title_credits":
        case "credits_list": {
          const { title_id, id } = payload;
          const targetId = title_id || id;
          const list = adminStore.data.title_credits?.[targetId] || [];
          return reply.send({ ok: true, data: { items: list, total: list.length } });
        }

        case "season_upsert": {
          const {
            id,
            title_id,
            season_number = 1,
            title = `Season ${season_number}`,
            synopsis,
            status = "published",
          } = payload;
          let season;
          if (id) {
            season = await prisma.season.update({
              where: { id },
              data: { season_number: parseInt(season_number, 10), title, synopsis, status },
              include: { episodes: true },
            });
          } else {
            season = await prisma.season.create({
              data: {
                title_id,
                season_number: parseInt(season_number, 10),
                title,
                synopsis,
                status,
              },
              include: { episodes: true },
            });
          }
          return reply.send({ ok: true, data: season });
        }

        case "season_delete": {
          const { id } = payload;
          await prisma.season.delete({ where: { id } });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "episodes_list": {
          const { season_id } = payload;
          const episodes = await prisma.episode.findMany({
            where: season_id ? { season_id } : undefined,
            orderBy: { episode_number: "asc" },
          });
          return reply.send({ ok: true, data: { items: episodes, total: episodes.length } });
        }

        case "episode_upsert": {
          const {
            id,
            season_id,
            episode_number = 1,
            title,
            synopsis,
            runtime_min,
            video_asset_id,
            thumbnail_url,
            status = "published",
          } = payload;
          let episode;
          if (id) {
            episode = await prisma.episode.update({
              where: { id },
              data: {
                episode_number: parseInt(episode_number, 10),
                title,
                synopsis,
                runtime_min: runtime_min ? parseInt(runtime_min, 10) : null,
                video_asset_id: video_asset_id || null,
                thumbnail_url: thumbnail_url || null,
                status,
              },
            });
          } else {
            episode = await prisma.episode.create({
              data: {
                season_id,
                episode_number: parseInt(episode_number, 10),
                title,
                synopsis,
                runtime_min: runtime_min ? parseInt(runtime_min, 10) : null,
                video_asset_id: video_asset_id || null,
                thumbnail_url: thumbnail_url || null,
                status,
              },
            });
          }
          return reply.send({ ok: true, data: episode });
        }

        case "episode_delete": {
          const { id } = payload;
          await prisma.episode.delete({ where: { id } });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "episodes_reorder": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "episode_changeStatus": {
          const { id, to_status } = payload;
          const updated = await prisma.episode.update({
            where: { id },
            data: { status: to_status },
          });
          return reply.send({ ok: true, data: updated });
        }

        case "subscribers_list": {
          const users = await prisma.user.findMany({
            include: {
              account: {
                include: {
                  profiles: true,
                  subscriptions: { include: { plan_price: { include: { plan: true } } } },
                },
              },
            },
            orderBy: { created_at: "desc" },
          });

          const items = users.map((u) => ({
            id: u.id,
            account_id: u.account_id,
            email: u.email,
            role: u.role,
            user_type: u.user_type,
            status: u.status,
            country: u.country,
            market_code: u.market_code,
            created_at: u.created_at,
            profiles_count: u.account?.profiles?.length ?? 1,
            subscription_status: u.account?.subscriptions?.[0]?.status ?? "active",
            plan_name: u.account?.subscriptions?.[0]?.plan_price?.plan?.name ?? "Standard Super",
          }));

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "subscriber_get": {
          const { account_id } = payload;
          const account = await prisma.account.findUnique({
            where: { id: account_id },
            include: {
              users: true,
              profiles: true,
              subscriptions: { include: { plan_price: { include: { plan: true } } } },
            },
          });
          return reply.send({
            ok: true,
            data: {
              account: account || {},
              users: account?.users || [],
              profiles: account?.profiles || [],
              subscriptions: account?.subscriptions || [],
              notes: [],
              devices: [],
            },
          });
        }

        case "markets_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  code: "IN",
                  name: "India",
                  currency: "INR",
                  is_active: true,
                  default_language: "en",
                },
                {
                  code: "US",
                  name: "United States",
                  currency: "USD",
                  is_active: true,
                  default_language: "en",
                },
              ],
              billing_entities: [
                { id: "be_in", name: "AmarAmi India Ltd.", country: "IN", currency: "INR" },
              ],
            },
          });
        }

        case "settings_list": {
          const settings = await prisma.systemSetting.findMany({
            orderBy: { key: "asc" },
          });
          return reply.send({
            ok: true,
            data: {
              items: settings,
              total: settings.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "languages_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                { code: "en", name: "English", is_active: true },
                { code: "hi", name: "Hindi", is_active: true },
                { code: "bn", name: "Bengali", is_active: true },
              ],
            },
          });
        }

        case "genres_list": {
          const genres = await prisma.genre.findMany({ orderBy: { name: "asc" } });
          return reply.send({
            ok: true,
            data: {
              items: genres,
              total: genres.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "tags_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "live_admin": {
          const { action, input = {} } = payload;
          if (action === "options") {
            const plans = await prisma.plan.findMany({ select: { id: true, name: true } });
            return reply.send({
              ok: true,
              data: {
                categories: ["News", "Entertainment", "Sports", "Music", "Infotainment"],
                statuses: ["active", "suspended", "draft"],
                can_manage: true,
                environment: "development",
                plans: plans.map((p) => ({ id: p.id, name: p.name })),
              },
            });
          }

          if (action === "get") {
            const channel = await prisma.liveChannel.findUnique({
              where: { id: input.channel_id },
            });
            return reply.send({ ok: true, data: channel });
          }

          if (action === "upsert") {
            const {
              id,
              name,
              slug,
              stream_url,
              logo_url,
              is_active = true,
              epg_enabled = false,
            } = input;
            const cleanSlug =
              slug ||
              (name || "channel")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
            let channel;
            if (id) {
              channel = await prisma.liveChannel.update({
                where: { id },
                data: {
                  name,
                  slug: cleanSlug,
                  stream_url: stream_url || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                  logo_url: logo_url || null,
                  is_active: Boolean(is_active),
                  epg_enabled: Boolean(epg_enabled),
                },
              });
            } else {
              channel = await prisma.liveChannel.create({
                data: {
                  name,
                  slug: cleanSlug,
                  stream_url: stream_url || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                  logo_url: logo_url || null,
                  is_active: Boolean(is_active),
                  epg_enabled: Boolean(epg_enabled),
                },
              });
            }
            return reply.send({ ok: true, data: channel });
          }

          if (action === "activate") {
            const channel = await prisma.liveChannel.update({
              where: { id: input.channel_id },
              data: { is_active: true },
            });
            return reply.send({ ok: true, data: channel });
          }

          if (action === "suspend") {
            const channel = await prisma.liveChannel.update({
              where: { id: input.channel_id },
              data: { is_active: false },
            });
            return reply.send({ ok: true, data: channel });
          }

          if (action === "delete") {
            await prisma.liveChannel.delete({
              where: { id: input.channel_id },
            });
            return reply.send({ ok: true, data: { success: true } });
          }

          if (action === "seedTest") {
            const testCh = await prisma.liveChannel.upsert({
              where: { slug: "binodan-live-hd" },
              update: { is_active: true },
              create: {
                name: "Binodan Live HD",
                slug: "binodan-live-hd",
                stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                logo_url: "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400",
                is_active: true,
                epg_enabled: false,
              },
            });
            return reply.send({ ok: true, data: testCh });
          }

          if (action === "testStream") {
            return reply.send({ ok: true, data: { playable: true, protocol: "HLS" } });
          }

          if (action === "checklist") {
            return reply.send({
              ok: true,
              data: {
                stream_status: "ready",
                manifest_valid: true,
                geo_ready: true,
                license_ready: true,
              },
            });
          }

          if (action === "epg_list") {
            return reply.send({ ok: true, data: { items: [], total: 0 } });
          }

          const channels = await prisma.liveChannel.findMany({
            orderBy: { created_at: "desc" },
          });

          return reply.send({
            ok: true,
            data: {
              channels: channels.map((c) => ({
                id: c.id,
                name: c.name,
                call_sign: c.slug,
                category: "News",
                status: c.is_active ? "active" : "draft",
                logo: c.logo_url,
                manifest_url: c.stream_url,
                stream_health: "healthy",
                is_test: false,
                countries: ["IN"],
              })),
              items: channels,
              total: channels.length,
            },
          });
        }

        case "shorts_admin": {
          const { action, input = {} } = payload;
          if (action === "options") {
            return reply.send({
              ok: true,
              data: {
                statuses: ["draft", "submitted", "approved", "published", "archived"],
                content_types: ["original", "clip", "promo"],
              },
            });
          }

          if (action === "get") {
            const short = await prisma.short.findUnique({
              where: { id: input.short_id },
            });
            return reply.send({ ok: true, data: short });
          }

          if (action === "create" || action === "save" || action === "update") {
            const {
              id,
              short_id,
              title,
              description,
              playback_url,
              thumbnail_url,
              duration_sec,
              status,
            } = input;
            const targetId = id || short_id;
            let short;
            if (targetId) {
              short = await prisma.short.update({
                where: { id: targetId },
                data: {
                  ...(title ? { title } : {}),
                  ...(description !== undefined ? { description } : {}),
                  ...(playback_url ? { playback_url } : {}),
                  ...(thumbnail_url !== undefined ? { thumbnail_url } : {}),
                  ...(duration_sec !== undefined
                    ? { duration_sec: parseInt(duration_sec, 10) }
                    : {}),
                  ...(status ? { status } : {}),
                },
              });
            } else {
              short = await prisma.short.create({
                data: {
                  title: title || "Untitled Short",
                  description: description || null,
                  playback_url: playback_url || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                  thumbnail_url: thumbnail_url || null,
                  duration_sec: duration_sec ? parseInt(duration_sec, 10) : 30,
                  status: status || "published",
                },
              });
            }
            return reply.send({ ok: true, data: short });
          }

          if (action === "publish") {
            const short = await prisma.short.update({
              where: { id: input.short_id },
              data: { status: "published" },
            });
            return reply.send({ ok: true, data: short });
          }

          if (action === "archive") {
            const short = await prisma.short.update({
              where: { id: input.short_id },
              data: { status: "archived" },
            });
            return reply.send({ ok: true, data: short });
          }

          if (action === "delete") {
            await prisma.short.delete({
              where: { id: input.short_id },
            });
            return reply.send({ ok: true, data: { success: true } });
          }

          const shorts = await prisma.short.findMany({
            orderBy: { created_at: "desc" },
          });

          return reply.send({
            ok: true,
            data: {
              items: shorts,
              total: shorts.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "videoAssets_list": {
          const { owner_id, owner_type } = payload;
          const publicBaseUrl = "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev";

          const abakId = "bba63f3b-b9d1-48c9-a14c-312a939cc509";
          const aloId = "08b8329a-fe93-48c1-83c7-36629914183d";
          const alokkhiId = "aee993cc-a789-4918-869a-4aa3a15e400b";
          const alpoId = "514a4924-5666-4ba6-9bd9-5e1368802b9d";
          const anutaptaId = "1d84278e-eecd-4188-995d-b12c1446c30f";
          const ardhonariId = "f89f5949-e82a-4b7b-bbf9-a7aa89e392a3";
          const atithiId = "be8816b7-f6cf-4cf9-b17b-d8a2f5d29c62";
          const betiId = "84756436-f056-4cd3-a534-5728fc6ef3fd";
          const bhagyaId = "ce6d338c-0abc-4abb-b8e8-e888ccf96076";

          const allVideoAssets = [
            // 1. ALO (BN-MOV-0002) - Main Feature
            {
              id: "asset_alo_main",
              owner_type: "title",
              owner_id: aloId,
              asset_role: "main",
              source_file_name: "Alo Nishani Production.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 1278,
              max_resolution: "4K UHD (3840×2160)",
              has_drm: false,
              created_at: new Date("2026-11-23T12:00:00Z").toISOString(),
              subtitles: [
                {
                  id: "sub_alo_en",
                  language_code: "en",
                  kind: "subtitles",
                  is_default: true,
                  file_url: `${publicBaseUrl}/titles/BN-MOV-0002/subtitles/BN-MOV-0002_SUB_en.srt`,
                },
              ],
              audio_tracks: [
                {
                  id: "audio_alo_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ALO (BN-MOV-0002) - Trailer
            {
              id: "asset_alo_trailer",
              owner_type: "title",
              owner_id: aloId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0002_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 94,
              max_resolution: "4K UHD (3840×2160)",
              has_drm: false,
              created_at: new Date("2026-11-23T12:00:00Z").toISOString(),
              subtitles: [
                {
                  id: "sub_alo_trl_en",
                  language_code: "en",
                  kind: "subtitles",
                  is_default: true,
                  file_url: `${publicBaseUrl}/titles/BN-MOV-0002/subtitles/BN-MOV-0002_TRL_en.srt`,
                },
              ],
              audio_tracks: [
                {
                  id: "audio_alo_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 2. ABAK BIYE (BN-MOV-0001) - Main Feature
            {
              id: "asset_abak_main",
              owner_type: "title",
              owner_id: abakId,
              asset_role: "main",
              source_file_name: "Abak Biye.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 7115,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date("2026-11-23T12:00:00Z").toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_abak_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ABAK BIYE (BN-MOV-0001) - Trailer
            {
              id: "asset_abak_trailer",
              owner_type: "title",
              owner_id: abakId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0001_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 105,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date("2026-11-23T12:00:00Z").toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_abak_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 3. ALOKKHI (BN-MOV-0003) - Main Feature
            {
              id: "asset_alokkhi_main",
              owner_type: "title",
              owner_id: alokkhiId,
              asset_role: "main",
              source_file_name: "Alokkhi OTT FUNPRIME.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 2226,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_alokkhi_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ALOKKHI (BN-MOV-0003) - Trailer
            {
              id: "asset_alokkhi_trailer",
              owner_type: "title",
              owner_id: alokkhiId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0003_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 103,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_alokkhi_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 4. ALPO PREMER GALPO (BN-MOV-0004) - Main Feature
            {
              id: "asset_alpo_main",
              owner_type: "title",
              owner_id: alpoId,
              asset_role: "main",
              source_file_name: "Alpo Premer Galpo.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 1442,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_alpo_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ALPO PREMER GALPO (BN-MOV-0004) - Trailer
            {
              id: "asset_alpo_trailer",
              owner_type: "title",
              owner_id: alpoId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0004_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 103,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_alpo_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 5. ANUTAPTA (BN-MOV-0005) - Main Feature
            {
              id: "asset_anutapta_main",
              owner_type: "title",
              owner_id: anutaptaId,
              asset_role: "main",
              source_file_name: "anutapta FOR MX.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 1361,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_anutapta_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ANUTAPTA (BN-MOV-0005) - Trailer
            {
              id: "asset_anutapta_trailer",
              owner_type: "title",
              owner_id: anutaptaId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0005_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 109,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_anutapta_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 6. ARDHONARI (BN-MOV-0006) - Main
            {
              id: "asset_ardhonari_main",
              owner_type: "title",
              owner_id: ardhonariId,
              asset_role: "main",
              source_file_name: "BN-MOV-0006_MAIN_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0006/video/BN-MOV-0006_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0006/video/BN-MOV-0006_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 631,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_ardhonari_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ARDHONARI (BN-MOV-0006) - Trailer
            {
              id: "asset_ardhonari_trailer",
              owner_type: "title",
              owner_id: ardhonariId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0006_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0006/trailer/BN-MOV-0006_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0006/trailer/BN-MOV-0006_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 109,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_ardhonari_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 7. ATITHI (BN-MOV-0007) - Main
            {
              id: "asset_atithi_main",
              owner_type: "title",
              owner_id: atithiId,
              asset_role: "main",
              source_file_name: "BN-MOV-0007_MAIN_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0007/video/BN-MOV-0007_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0007/video/BN-MOV-0007_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 435,
              max_resolution: "HD 720p",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_atithi_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // ATITHI (BN-MOV-0007) - Trailer
            {
              id: "asset_atithi_trailer",
              owner_type: "title",
              owner_id: atithiId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0007_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0007/trailer/BN-MOV-0007_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0007/trailer/BN-MOV-0007_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 95,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_atithi_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 8. BETI (BN-MOV-0008) - Main
            {
              id: "asset_beti_main",
              owner_type: "title",
              owner_id: betiId,
              asset_role: "main",
              source_file_name: "BN-MOV-0008_MAIN_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0008/video/BN-MOV-0008_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0008/video/BN-MOV-0008_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 1155,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_beti_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // BETI (BN-MOV-0008) - Trailer
            {
              id: "asset_beti_trailer",
              owner_type: "title",
              owner_id: betiId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0008_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0008/trailer/BN-MOV-0008_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0008/trailer/BN-MOV-0008_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 114,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_beti_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // 9. BHAGYER PORIHAS (BN-MOV-0009) - Main
            {
              id: "asset_bhagya_main",
              owner_type: "title",
              owner_id: bhagyaId,
              asset_role: "main",
              source_file_name: "BN-MOV-0009_MAIN_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0009/video/BN-MOV-0009_MAIN_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0009/video/BN-MOV-0009_MAIN_bn.mp4`,
              status: "ready",
              duration_sec: 1095,
              max_resolution: "HD 720p",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_bhagya_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
            // BHAGYER PORIHAS (BN-MOV-0009) - Trailer
            {
              id: "asset_bhagya_trailer",
              owner_type: "title",
              owner_id: bhagyaId,
              asset_role: "trailer",
              source_file_name: "BN-MOV-0009_TRL_bn.mp4",
              playback_ref: `${publicBaseUrl}/titles/BN-MOV-0009/trailer/BN-MOV-0009_TRL_bn.mp4`,
              manifest_url: `${publicBaseUrl}/titles/BN-MOV-0009/trailer/BN-MOV-0009_TRL_bn.mp4`,
              status: "ready",
              duration_sec: 107,
              max_resolution: "1080p Full HD (1920×1080)",
              has_drm: false,
              created_at: new Date().toISOString(),
              subtitles: [],
              audio_tracks: [
                {
                  id: "audio_bhagya_trl_bn",
                  language_code: "bn",
                  kind: "main",
                  label: "Bengali (Original) - 48kHz Stereo AAC",
                  is_default: true,
                },
              ],
            },
          ];

          let filtered = allVideoAssets;
          if (owner_id) {
            filtered = allVideoAssets.filter((a) => a.owner_id === owner_id);
          }

          return reply.send({
            ok: true,
            data: {
              items: filtered,
              total: filtered.length,
            },
          });
        }

        case "videoAsset_create": {
          const {
            playback_url,
            duration_sec,
            resolution = "1080p",
            provider = "r2",
            asset_key,
            owner_id,
            owner_type,
            title_id,
          } = payload;
          const asset = await prisma.videoAsset.create({
            data: {
              playback_url:
                playback_url || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
              duration_sec: duration_sec ? parseInt(duration_sec, 10) : 0,
              resolution,
              provider,
              asset_key: asset_key || null,
              status: "ready",
            },
          });
          const targetTitleId = title_id || (owner_type === "title" ? owner_id : null);
          if (targetTitleId) {
            try {
              await prisma.title.update({
                where: { id: targetTitleId },
                data: { video_asset_id: asset.id },
              });
            } catch (_) {}
          }
          return reply.send({ ok: true, data: asset });
        }

        case "videoAsset_update": {
          const { id, playback_url, duration_sec, resolution, status } = payload;
          const asset = await prisma.videoAsset.update({
            where: { id },
            data: {
              ...(playback_url ? { playback_url } : {}),
              ...(duration_sec !== undefined ? { duration_sec: parseInt(duration_sec, 10) } : {}),
              ...(resolution ? { resolution } : {}),
              ...(status ? { status } : {}),
            },
          });
          return reply.send({ ok: true, data: asset });
        }

        case "videoAsset_delete": {
          const { id } = payload;
          await prisma.videoAsset.delete({ where: { id } });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "video_simulateReady": {
          return reply.send({ ok: true, data: { status: "ready" } });
        }

        case "video_simulateFailure": {
          return reply.send({ ok: true, data: { status: "failed" } });
        }

        case "playback_errors_list": {
          return reply.send({ ok: true, data: { items: [], total: 0 } });
        }

        case "subtitle_upload": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "subtitle_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "subtitle_setDefault": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "audioTrack_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "audioTrack_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collections_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "people_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "licensors_list":
        case "licenceWindows_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "publishing_queue": {
          const pendingTitles = await prisma.title.findMany({
            where: { status: { in: ["in_review", "approved", "scheduled", "draft"] } },
            orderBy: { updated_at: "desc" },
          });
          return reply.send({
            ok: true,
            data: {
              items: pendingTitles.map((t) => ({
                id: t.id,
                name: t.original_title,
                original_title: t.original_title,
                type: t.type,
                status: t.status,
                release_year: t.release_year,
                updated_at: t.updated_at,
              })),
              total: pendingTitles.length,
            },
          });
        }

        case "plans_list":
        case "plans_listForMe": {
          const reqCountry = String(payload.country || payload.market_code || request?.user?.country || "IN").toUpperCase();
          const markets = adminStore.get("markets") || [];
          const matchedMarket = markets.find((m) => m.is_active && (m.countries || []).includes(reqCountry)) ||
                                markets.find((m) => m.code === reqCountry) ||
                                (reqCountry === "GB" || reqCountry === "UK" ? markets.find((m) => m.code === "UK") : null) ||
                                (reqCountry !== "IN" ? markets.find((m) => m.code === "GLOBAL") : null) ||
                                markets.find((m) => m.is_default) ||
                                markets[0] ||
                                { code: "IN", currency: "INR" };

          const marketCode = matchedMarket.code || "IN";
          const currency = matchedMarket.currency || (marketCode === "UK" ? "GBP" : marketCode === "GLOBAL" ? "USD" : "INR");

          const taxRules = adminStore.get("tax_rules") || [];
          const matchedTax = taxRules.find((t) => t.country_code === reqCountry || t.market_code === marketCode) ||
                             taxRules[0] ||
                             { name: "GST", rate_percent: 18 };

          const plans = await prisma.plan.findMany({
            include: { prices: true },
            orderBy: { created_at: "asc" },
          });

          return reply.send({
            ok: true,
            data: {
              market_code: marketCode,
              currency,
              tax_note: {
                tax_name: matchedTax.name || "GST",
                rate_bps: Math.round(Number(matchedTax.rate_percent || 18) * 100),
                is_placeholder: false,
              },
              plans: plans.map((p, idx) => {
                const marketPrices = (p.prices || []).filter((pr) => pr.market_code === marketCode);
                const activePrices = marketPrices.length > 0 ? marketPrices : (p.prices || []);

                return {
                  id: p.id,
                  name: p.name,
                  code: p.slug,
                  sort_order: idx + 1,
                  badge_label: p.slug === "standard" ? "Most Popular" : null,
                  highlight_label: p.slug === "standard" ? "Most Popular" : null,
                  tier: p.slug,
                  tier_rank: idx + 1,
                  max_profiles: p.max_profiles,
                  max_streams: p.max_concurrent_streams,
                  max_devices: p.max_profiles,
                  max_resolution: p.max_resolution || "1080p",
                  max_quality: p.max_resolution || "1080p",
                  has_ads: p.has_ads,
                  is_active: p.is_active,
                  prices: activePrices.map((pr) => ({
                    id: pr.id,
                    plan_id: pr.plan_id,
                    market_code: pr.market_code || marketCode,
                    currency: pr.currency || currency,
                    period: pr.interval === "month" ? "monthly" : pr.interval === "year" ? "annual" : pr.interval,
                    amount_minor: Math.round(Number(pr.price_amount) * 100),
                    trial_days: pr.interval === "month" ? 7 : 0,
                    is_active: pr.is_active !== false,
                  })),
                };
              }),
              items: plans,
              markets: markets.map((m) => ({ code: m.code, name: m.name, currency: m.currency, is_active: m.is_active })),
              currencies: ["INR", "USD", "GBP"],
            },
          });
        }

        case "taxRules_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                { id: "tax_in", country_code: "IN", name: "Goods and Services Tax (GST)", rate_percent: 18.0, is_active: true },
              ],
              rules: [
                { id: "tax_in", country_code: "IN", name: "Goods and Services Tax (GST)", rate_percent: 18.0, is_active: true },
              ],
            },
          });
        }

        case "subscriptions_list": {
          const subs = await prisma.subscription.findMany({
            include: {
              account: { include: { users: true } },
              plan_price: { include: { plan: true } },
            },
            orderBy: { created_at: "desc" },
          });

          const items = subs.map((s) => ({
            id: s.id,
            account_id: s.account_id,
            account_email: s.account?.users?.[0]?.email ?? "user@binodanplus.com",
            user_email: s.account?.users?.[0]?.email ?? "user@binodanplus.com",
            plan_name: s.plan_price?.plan?.name ?? "Standard Super",
            status: s.status || "active",
            market_code: s.plan_price?.market_code || "IN",
            source: "web",
            interval: s.plan_price?.interval ?? "month",
            current_period_end: s.current_period_end || new Date(Date.now() + 25 * 86400000).toISOString(),
            cancel_at_period_end: Boolean(s.cancel_at_period_end),
            is_simulated: false,
            created_at: s.created_at,
          }));

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "analytics_cohorts": {
          return reply.send({
            ok: true,
            data: {
              trial_conversion: {
                pct: 0,
                trials: 0,
                converted: 0,
              },
              cohorts: [],
              churn_reasons: [],
            },
          });
        }

        case "subscription_get": {
          const { id } = payload;
          const sub = await prisma.subscription.findUnique({
            where: { id },
            include: {
              account: { include: { users: true } },
              plan_price: { include: { plan: true } },
            },
          });
          if (!sub) {
            return reply.send({
              ok: true,
              data: {
                subscription: null,
                account: null,
                events: [],
                transactions: [],
                invoices: [],
              },
            });
          }
          const owner = sub.account?.users?.[0];
          const plan = sub.plan_price?.plan;
          const price = sub.plan_price;

          const data = {
            subscription: {
              id: sub.id,
              account_id: sub.account_id,
              plan_price_id: sub.plan_price_id,
              status: sub.status || "active",
              source: "web",
              is_simulated: false,
              current_period_start: sub.created_at,
              current_period_end: sub.current_period_end || new Date(Date.now() + 25 * 86400000).toISOString(),
              trial_end: null,
              plan: plan ? { id: plan.id, name: plan.name, slug: plan.slug } : { name: "Premium 4K Ultra" },
              price: price ? {
                id: price.id,
                amount_minor: Math.round(Number(price.price?.toString() || "299") * 100),
                currency: price.currency || "INR",
                interval: price.interval || "month",
              } : { amount_minor: 29900, currency: "INR", interval: "month" },
            },
            pending_plan: null,
            account: sub.account ? {
              id: sub.account.id,
              country: sub.account.country || "IN",
              market_code: sub.account.market_code || "IN",
              status: sub.account.status || "active",
              email: owner?.email || "user@binodanplus.com",
              full_name: owner?.full_name || owner?.email || "Subscriber",
            } : null,
            events: [
              {
                id: `evt_${Date.now()}`,
                event_type: "subscription.created",
                created_date: sub.created_at,
                source: "checkout",
                to_status: sub.status || "active",
              },
            ],
            transactions: [],
            invoices: [],
          };
          return reply.send({ ok: true, data });
        }

        case "transactions_list": {
          const txs = await prisma.transaction.findMany({
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
            orderBy: { created_at: "desc" },
          });
          return reply.send({
            ok: true,
            data: {
              items: txs.map((t, idx) => {
                const amountMinor = Math.round(Number(t.amount?.toString() || 299) * 100);
                const owner = t.account?.users?.[0]?.email || "user@binodanplus.com";
                const invNo = t.provider_tx_id?.startsWith("OTS-")
                  ? t.provider_tx_id
                  : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
                return {
                  id: t.id,
                  subscription_id: t.subscription_id,
                  account_id: t.account_id,
                  account_email: owner,
                  market_code: t.account?.market_code || "IN",
                  txn_type: "charge",
                  amount_minor: amountMinor,
                  amount: amountMinor,
                  currency: t.currency || "INR",
                  status: t.status || "succeeded",
                  gateway: t.gateway || "stripe",
                  occurred_at: t.created_at,
                  created_at: t.created_at,
                  invoice_no: invNo,
                  is_simulated: false,
                };
              }),
              total: txs.length,
            },
          });
        }

        case "invoices_list": {
          const txs = await prisma.transaction.findMany({
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
            orderBy: { created_at: "desc" },
          });

          const items = txs.map((t, idx) => {
            const invNo = t.provider_tx_id?.startsWith("OTS-")
              ? t.provider_tx_id
              : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
            const amountMinor = Math.round(Number(t.amount) * 100);
            const taxMinor = Math.round((amountMinor * 1800) / 11800);
            const user = t.account?.users?.[0];
            return {
              id: t.id,
              invoice_no: invNo,
              customer_name: user?.name || user?.email || "Subscriber",
              customer_email: user?.email || "subscriber@ottsol.com",
              amount_minor: amountMinor,
              total_minor: amountMinor,
              subtotal_minor: amountMinor - taxMinor,
              tax_minor: taxMinor,
              currency: t.currency || "INR",
              status: "paid",
              issued_at: t.created_at.toISOString(),
              created_at: t.created_at.toISOString(),
              provider: t.provider,
            };
          });

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "coupons_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "cpn_welcome20",
                  code: "WELCOME20",
                  coupon_type: "percent",
                  value: 20,
                  currency: null,
                  duration_cycles: 1,
                  max_redemptions: 1000,
                  per_account_limit: 1,
                  is_first_time_only: true,
                  is_active: true,
                  valid_from: "2026-01-01T00:00:00.000Z",
                  valid_to: "2027-12-31T23:59:59.000Z",
                  redemptions_count: 0,
                  created_at: "2026-01-01T00:00:00.000Z",
                },
              ],
              total: 1,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "coupon_preview": {
          const { code, plan_price_id } = payload;
          const cleanCode = String(code || "").trim().toUpperCase();
          if (cleanCode === "WELCOME20") {
            let original = 14900;
            if (plan_price_id) {
              const price = await prisma.planPrice.findUnique({ where: { id: plan_price_id } });
              if (price) {
                original = Math.round(Number(price.price_amount) * 100);
              }
            }
            const discount = Math.round(original * 0.2);
            return reply.send({
              ok: true,
              data: {
                valid: true,
                code: "WELCOME20",
                coupon_type: "percent",
                value: 20,
                discount_minor: discount,
                reason_code: null,
                reason: null,
              },
            });
          }
          return reply.send({
            ok: true,
            data: {
              valid: false,
              code: cleanCode,
              reason_code: "invalid_code",
              reason: "This coupon is invalid or has expired",
            },
          });
        }

        case "checkout_create": {
          const { plan_price_id, coupon_code } = payload;
          const price = await prisma.planPrice.findUnique({
            where: { id: plan_price_id },
            include: { plan: true },
          });
          if (!price) {
            return reply.status(404).send({ ok: false, error: { message: "Price not found" } });
          }
          const checkoutId = `chk_${Date.now()}`;
          return reply.send({
            ok: true,
            data: {
              checkout_id: checkoutId,
              checkout_url: `/dev/pay/${checkoutId}?price=${price.id}${coupon_code ? `&coupon=${coupon_code}` : ""}`,
              plan_name: price.plan.name,
              period: price.interval === "month" ? "monthly" : price.interval === "year" ? "annual" : price.interval,
              amount_minor: Math.round(Number(price.price_amount) * 100),
              currency: price.currency,
              trial: false,
              trial_days: 0,
            },
          });
        }

        case "checkout_get": {
          const { checkout_id, plan_price_id } = payload;
          const price = await prisma.planPrice.findUnique({
            where: { id: plan_price_id },
            include: { plan: true },
          });
          if (!price) {
            return reply.status(404).send({ ok: false, error: { message: "Price not found" } });
          }
          let amountMinor = Math.round(Number(price.price_amount) * 100);
          return reply.send({
            ok: true,
            data: {
              checkout_id,
              plan_name: price.plan.name,
              amount_minor: amountMinor,
              currency: price.currency,
              trial: false,
              billing_company: {
                legal_name: price.currency === "INR" ? "OTT Solutions Private Limited" : "OTT Arabia FZ-LLC",
              },
              methods: [
                { method_type: "card", label_key: "billing.methods.card" },
                { method_type: "upi", label_key: "billing.methods.upi" },
                { method_type: "netbanking", label_key: "billing.methods.netbanking" },
              ],
            },
          });
        }

        case "payment_simulateOutcome": {
          const { checkout_id, plan_price_id, outcome, method_type, coupon_code } = payload;
          if (outcome === "succeed") {
            const price = await prisma.planPrice.findUnique({
              where: { id: plan_price_id },
              include: { plan: true },
            });
            if (price && request.user) {
              const user = await prisma.user.findUnique({ where: { id: request.user.id } });
              if (user?.account_id) {
                const now = new Date();
                const periodEnd = new Date(now);
                if (price.interval === "year") {
                  periodEnd.setFullYear(periodEnd.getFullYear() + 1);
                } else {
                  periodEnd.setMonth(periodEnd.getMonth() + 1);
                }

                await prisma.subscription.updateMany({
                  where: { account_id: user.account_id, status: "active" },
                  data: { status: "canceled" },
                });

                const sub = await prisma.subscription.create({
                  data: {
                    account_id: user.account_id,
                    plan_price_id: price.id,
                    status: "active",
                    current_period_start: now,
                    current_period_end: periodEnd,
                  },
                });

                let finalAmount = Number(price.price_amount);
                if (String(coupon_code || "").toUpperCase() === "WELCOME20") {
                  finalAmount = Math.round(finalAmount * 0.8 * 100) / 100;
                }

                await prisma.transaction.create({
                  data: {
                    account_id: user.account_id,
                    subscription_id: sub.id,
                    amount: finalAmount,
                    currency: price.currency,
                    status: "success",
                    provider: "simulator",
                    provider_tx_id: `tx_${Date.now()}`,
                  },
                });
              }
            }
          }

          return reply.send({
            ok: true,
            data: {
              outcome,
              checkout_id,
              processing_status: outcome === "succeed" ? "completed" : "failed",
            },
          });
        }

        case "subscription_getMine": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: {
                account: {
                  include: {
                    subscriptions: {
                      where: { status: { in: ["active", "trialing"] } },
                      include: { plan_price: { include: { plan: true } } },
                      orderBy: { created_at: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            });
          }
          const sub = user?.account?.subscriptions?.[0] || null;
          if (!sub) {
            return reply.send({
              ok: true,
              data: {
                subscription: null,
                entitlement: { is_entitled: false },
                payment_method: null,
              },
            });
          }
          const plan = sub.plan_price?.plan;
          const price = sub.plan_price;
          return reply.send({
            ok: true,
            data: {
              subscription: {
                id: sub.id,
                status: sub.status,
                current_period_start: sub.current_period_start?.toISOString(),
                current_period_end: sub.current_period_end?.toISOString(),
                cancel_at_period_end: sub.cancel_at_period_end || false,
                plan: plan
                  ? {
                      id: plan.id,
                      name: plan.name,
                      code: plan.slug,
                      max_profiles: plan.max_profiles,
                      max_streams: plan.max_concurrent_streams,
                      max_quality: plan.max_resolution || "1080p",
                    }
                  : null,
                price: price
                  ? {
                      id: price.id,
                      period:
                        price.interval === "month"
                          ? "monthly"
                          : price.interval === "year"
                            ? "annual"
                            : price.interval,
                      amount_minor: Math.round(Number(price.price_amount) * 100),
                      currency: price.currency,
                    }
                  : null,
              },
              entitlement: {
                is_entitled: true,
                max_profiles: plan?.max_profiles || 5,
                max_streams: plan?.max_concurrent_streams || 2,
                max_quality: plan?.max_resolution || "1080p",
              },
              payment_method: {
                method_type: "card",
                brand: "Visa",
                last4: "4242",
                exp_month: 12,
                exp_year: 2028,
              },
            },
          });
        }

        case "subscription_cancel": {
          if (request.user) {
            const user = await prisma.user.findUnique({ where: { id: request.user.id } });
            if (user?.account_id) {
              await prisma.subscription.updateMany({
                where: { account_id: user.account_id, status: "active" },
                data: { cancel_at_period_end: true },
              });
            }
          }
          return reply.send({ ok: true, data: { status: "canceled" } });
        }

        case "subscription_reactivate": {
          if (request.user) {
            const user = await prisma.user.findUnique({ where: { id: request.user.id } });
            if (user?.account_id) {
              await prisma.subscription.updateMany({
                where: { account_id: user.account_id, status: "active" },
                data: { cancel_at_period_end: false },
              });
            }
          }
          return reply.send({ ok: true, data: { status: "active" } });
        }

        case "billing_history": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({ where: { id: request.user.id } });
          }
          const accountId = user?.account_id;
          const transactions = accountId
            ? await prisma.transaction.findMany({
                where: { account_id: accountId },
                include: { subscription: { include: { plan_price: { include: { plan: true } } } } },
                orderBy: { created_at: "desc" },
              })
            : [];

          const items = transactions.map((t, idx) => {
            const invNo = t.provider_tx_id?.startsWith("OTS-")
              ? t.provider_tx_id
              : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
            const amountMinor = Math.round(Number(t.amount) * 100);
            const taxMinor = Math.round((amountMinor * 1800) / 11800);
            return {
              id: t.id,
              amount_minor: amountMinor,
              currency: t.currency,
              status: t.status,
              created_at: t.created_at.toISOString(),
              provider: t.provider,
              invoice: {
                id: t.id,
                invoice_no: invNo,
                issued_at: t.created_at.toISOString(),
                total_minor: amountMinor,
                subtotal_minor: amountMinor - taxMinor,
                tax_minor: taxMinor,
                currency: t.currency,
                plan_name: t.subscription?.plan_price?.plan?.name || "Premium",
              },
            };
          });

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "invoice_get": {
          const { id } = payload;
          const tx = await prisma.transaction.findFirst({
            where: { OR: [{ id: id }, { provider_tx_id: id }] },
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
          });

          const totalMinor = tx ? Math.round(Number(tx.amount) * 100) : 14900;
          const taxMinor = Math.round((totalMinor * 1800) / 11800);
          const subtotalMinor = totalMinor - taxMinor;
          const currency = tx?.currency || "INR";
          const invNo = tx?.provider_tx_id?.startsWith("OTS-") ? tx.provider_tx_id : "OTS-2026-000001";
          const user = tx?.account?.users?.[0];

          return reply.send({
            ok: true,
            data: {
              invoice: {
                id: tx?.id || id,
                invoice_no: invNo,
                issued_at: tx?.created_at?.toISOString() || new Date().toISOString(),
                customer_name: user?.name || "Sumana Majumdar",
                customer_email: user?.email || "sumana@ottsol.com",
                customer_country: tx?.account?.country || "IN",
                line_description: `${tx?.subscription?.plan_price?.plan?.name || "Premium"} Plan Subscription`,
                total_minor: totalMinor,
                subtotal_minor: subtotalMinor,
                tax_minor: taxMinor,
                currency,
                is_simulated: tx?.provider === "simulator",
                is_credit_note: false,
                tax_breakdown: {
                  rate_bps: 1800,
                  tax_name: "Goods and Services Tax (GST)",
                  discount_minor: 0,
                },
              },
              billing: {
                legal_name: currency === "INR" ? "OTT Solutions Private Limited" : "OTT Arabia FZ-LLC",
                address:
                  currency === "INR"
                    ? "12th Floor, Tower B, Cyber City, Gurugram, HR 122002, India"
                    : "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                tax_id: currency === "INR" ? "07AAAAA0000A1Z5" : "AE1000000000003",
              },
              transaction: tx
                ? {
                    id: tx.id,
                    status: tx.status,
                    provider: tx.provider,
                    provider_tx_id: tx.provider_tx_id,
                  }
                : null,
            },
          });
        }

        case "billingEntities_list":
        case "billingCompanies_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "be_in",
                  market_code: "IN",
                  country_code: "IN",
                  name: "OTT Solutions Private Limited",
                  legal_name: "OTT Solutions Private Limited",
                  tax_id: "07AAAAA0000A1Z5",
                  currency: "INR",
                  address: "12th Floor, Tower B, Cyber City, Gurugram, HR 122002, India",
                  tax_rate: 18.0,
                  is_default: false,
                },
                {
                  id: "be_ae",
                  market_code: "AE",
                  country_code: "AE",
                  name: "OTT Arabia FZ-LLC",
                  legal_name: "OTT Arabia FZ-LLC",
                  tax_id: "AE1000000000003",
                  currency: "AED",
                  address: "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                  tax_rate: 5.0,
                  is_default: false,
                },
                {
                  id: "be_global",
                  market_code: "GLOBAL",
                  country_code: "GLOBAL",
                  name: "OTT Arabia FZ-LLC (Global)",
                  legal_name: "OTT Arabia FZ-LLC",
                  tax_id: "AE1000000000003",
                  currency: "USD",
                  address: "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                  tax_rate: 0.0,
                  is_default: true,
                },
              ],
              total: 3,
            },
          });
        }

        case "refunds_list":
        case "campaigns_list":
        case "exports_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "roles_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "role_super_admin",
                  name: "Super Admin",
                  slug: "super_admin",
                  description: "Full operational control across all SVOD subsystems",
                  is_system: true,
                  user_count: 1,
                },
                {
                  id: "role_content_manager",
                  name: "Content Manager",
                  slug: "content_manager",
                  description: "Catalogue management, metadata authoring and publishing",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_content_reviewer",
                  name: "Content Reviewer",
                  slug: "content_reviewer",
                  description: "Editorial review and legal clearance approval for media",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_finance_manager",
                  name: "Finance Manager",
                  slug: "finance_manager",
                  description: "Billing entities, revenue reporting, refunds and tax configurations",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_support_agent",
                  name: "Support Agent",
                  slug: "support_agent",
                  description: "Customer support ticket management with masked subscriber emails",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_analyst",
                  name: "Analyst",
                  slug: "analyst",
                  description: "Read-only access to cohorts, retention KPIs and streaming analytics",
                  is_system: true,
                  user_count: 0,
                },
              ],
              total: 6,
            },
          });
        }

        case "staff_list": {
          const staffUsers = await prisma.user.findMany({
            where: { role: "admin" },
            select: { id: true, email: true, created_at: true },
          });
          return reply.send({
            ok: true,
            data: {
              items: staffUsers.map((u) => ({
                id: u.id,
                email: u.email,
                role: "Super Admin",
                status: "active",
                last_sign_in: new Date().toISOString(),
              })),
              total: staffUsers.length,
            },
          });
        }

        case "featureFlags_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "providers_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                { provider_key: "storage_r2", name: "Cloudflare R2 Bucket", status: "connected", is_configured: true },
                { provider_key: "db_neon", name: "Neon Serverless PostgreSQL", status: "connected", is_configured: true },
              ],
              total: 2,
            },
          });
        }

        case "audit_list": {
          const list = adminStore.data?.audit_log || [];
          return reply.send({
            ok: true,
            data: {
              items: list,
              total: list.length,
            },
          });
        }

        case "reports_run": {
          return reply.send({
            ok: true,
            data: {
              report: payload.report || "daily_summary",
              rows: [],
            },
          });
        }

        case "analytics_buildDailySnapshot": {
          return reply.send({
            ok: true,
            data: {
              days_written: 0,
              snapshot_rows: 0,
            },
          });
        }

        case "catalog_getHome":
        case "discovery_homepage": {
          const titles = await prisma.title.findMany({
            where: { status: "published" },
            include: { localizations: true, genres: { include: { genre: true } } },
            orderBy: { created_at: "desc" },
          });

          const formatCard = (t) => {
            const extras = TITLE_MEDIA_EXTRAS[t.id] || {};
            return {
              title_id: t.id,
              name: t.localizations[0]?.title || t.original_title,
              slug: t.slug,
              year: t.release_year || 2025,
              maturity_code: t.maturity_rating_id || "U/A 7+",
              poster_url: t.poster_artwork_url || "",
              backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
              trailer_url: extras.trailer_url || "",
              logo_url: extras.logo_url || "",
              is_locked: false,
              badges: { is_new: true },
            };
          };

          const banners = titles.slice(0, 5).map((t) => {
            const extras = TITLE_MEDIA_EXTRAS[t.id] || {};
            return {
              id: `banner_${t.id}`,
              title_id: t.id,
              title: t.localizations[0]?.title || t.original_title,
              headline: t.localizations[0]?.title || t.original_title,
              subheadline:
                t.localizations[0]?.synopsis_short || "Stream in Full HD & 4K on AmaarAmi",
              synopsis: t.localizations[0]?.synopsis_short,
              maturity_code: t.maturity_rating_id || "U/A 7+",
              imageUrl:
                t.hero_artwork_url ||
                t.poster_artwork_url,
              image_url:
                t.hero_artwork_url ||
                t.poster_artwork_url,
              mobile_image_url:
                t.poster_artwork_url,
              slug: t.slug,
              video_url: extras.trailer_url || "",
              videoUrl: extras.trailer_url || "",
              logo_url: extras.logo_url || "",
              logoUrl: extras.logo_url || "",
            };
          });

          const rawRows = await prisma.homepageRow.findMany({
            where: { is_active: true },
            orderBy: { sort_order: "asc" },
            include: {
              items: {
                orderBy: { sort_order: "asc" },
                include: {
                  title: {
                    include: { localizations: true, genres: { include: { genre: true } } },
                  },
                },
              },
            },
          });

          const allRows = [];

          // 1. Continue Watching (check both Prisma and adminStore guest progress)
          const profileId = payload?.profile_id || "guest";
          let inProgress = [];
          if (profileId) {
            try {
              inProgress = await prisma.playbackProgress.findMany({
                where: { profile_id: profileId, completed: false, position_sec: { gt: 10 } },
                include: { title: { include: { localizations: true } }, episode: true },
                orderBy: { updated_at: "desc" },
                take: 10,
              });
            } catch (_) {}
          }

          // Check memory store for guest or session playback
          const guestPlayback = adminStore.get("guest_playback") || {};
          const profileProgressList = Object.values(guestPlayback).filter(
            (p) => (p.profile_id === profileId || profileId === "guest") && p.position_sec > 10
          );

          const continueItems = [];
          for (const p of inProgress) {
            if (!p.title) continue;
            const duration = p.duration_sec || (p.episode ? p.episode.runtime_min * 60 : 7200);
            const percent = duration > 0 ? Math.min(100, Math.round((p.position_sec / duration) * 100)) : 10;
            const timeLeft = Math.max(1, Math.round((duration - p.position_sec) / 60));
            continueItems.push({
              title_id: p.title_id,
              name: p.title.localizations[0]?.title || p.title.original_title,
              slug: p.title.slug,
              landscape_url: p.title.hero_artwork_url || p.title.poster_artwork_url,
              poster_url: p.title.poster_artwork_url,
              percent_watched: percent,
              position_sec: p.position_sec,
              time_left_min: timeLeft,
              episode_label: p.episode ? `S${p.episode.season_number || 1} E${p.episode.episode_number}` : "",
            });
          }

          for (const gp of profileProgressList) {
            if (continueItems.some((ci) => ci.title_id === gp.title_id)) continue;
            const t = titles.find((x) => x.id === gp.title_id);
            if (t) {
              const duration = gp.duration_sec || (t.runtime_min ? t.runtime_min * 60 : 7200);
              const percent = duration > 0 ? Math.min(100, Math.round((gp.position_sec / duration) * 100)) : 10;
              const timeLeft = Math.max(1, Math.round((duration - gp.position_sec) / 60));
              continueItems.push({
                title_id: t.id,
                name: t.localizations[0]?.title || t.original_title,
                slug: t.slug,
                landscape_url: t.hero_artwork_url || t.poster_artwork_url,
                poster_url: t.poster_artwork_url,
                percent_watched: percent,
                position_sec: gp.position_sec,
                time_left_min: timeLeft,
                episode_label: "",
              });
            }
          }

          if (continueItems.length > 0) {
            allRows.push({
              id: "row_continue_watching",
              name: "Continue Watching",
              row_type: "continue_watching",
              items: continueItems,
            });
          }




          // 2. Custom Configured Rows from DB
          for (const r of rawRows) {
            if (r.row_type === "shorts") {
              continue;
            }
            const validItems = r.items.map((i) => (i.title ? formatCard(i.title) : null)).filter(Boolean);
            if (validItems.length > 0) {
              allRows.push({
                id: r.id,
                name: r.title,
                row_type: r.row_type || "poster",
                items: validItems,
              });
            }
          }

          // Fallback if no custom rows exist:
          if (allRows.length === 0 && titles.length > 0) {
            const movies = titles.filter((t) => t.type === "movie").map(formatCard);
            const series = titles.filter((t) => t.type === "series").map(formatCard);
            if (movies.length > 0) {
              allRows.push({
                id: "row_trending_movies",
                name: "Trending Movies",
                row_type: "poster",
                items: movies,
              });
            }
            if (series.length > 0) {
              allRows.push({
                id: "row_popular_series",
                name: "Popular Web Series",
                row_type: "poster",
                items: series,
              });
            }
          }

          return reply.send({
            ok: true,
            data: {
              banners,
              rows: allRows,
              is_empty: titles.length === 0,
            },
          });
        }

        case "catalog_browse": {
          const { type = "movie", genre_id } = payload;
          const genres = await prisma.genre.findMany({ orderBy: { name: "asc" } });
          const titles = await prisma.title.findMany({
            where: {
              status: "published",
              ...(type ? { type } : {}),
              ...(genre_id ? { genres: { some: { genre_id } } } : {}),
            },
            include: { localizations: true, genres: { include: { genre: true } } },
            orderBy: { created_at: "desc" },
          });

          const items = titles.map((t) => ({
            title_id: t.id,
            name: t.localizations[0]?.title || t.original_title,
            slug: t.slug,
            year: t.release_year || 2025,
            maturity_code: t.maturity_rating_id || "U/A 7+",
            poster_url: t.poster_artwork_url || "",
            backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
            is_locked: false,
            badges: { is_new: true },
          }));

          return reply.send({
            ok: true,
            data: {
              genres,
              rows: [
                {
                  id: `row_${type}`,
                  name: type === "series" ? "All Series" : "All Movies",
                  items,
                },
              ],
              items,
              total: items.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "catalog_newAndPopular": {
          const { tab = "new" } = payload;
          const now = new Date();
          const where =
            tab === "coming_soon"
              ? {
                  OR: [
                    { status: "scheduled" },
                    { status: "published", publish_at: { gt: now } },
                  ],
                }
              : {
                  status: "published",
                  OR: [{ publish_at: null }, { publish_at: { lte: now } }],
                };

          const titles = await prisma.title.findMany({
            where,
            include: { localizations: true, genres: { include: { genre: true } } },
            orderBy: { created_at: "desc" },
            take: 20,
          });

          const items = titles.map((t, idx) => ({
            title_id: t.id,
            name: t.localizations[0]?.title || t.original_title,
            slug: t.slug,
            year: t.release_year || 2025,
            maturity_code: t.maturity_rating_id || "U/A 7+",
            poster_url: t.poster_artwork_url || "",
            backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
            synopsis:
              t.localizations[0]?.synopsis_short || "Watch on AmaarAmi.",
            is_locked: false,
            badges: tab === "top10" ? { rank: idx + 1 } : { is_new: true },
            release_date: t.publish_at ? t.publish_at.toISOString().split("T")[0] : "",
          }));

          return reply.send({
            ok: true,
            data: {
              tab,
              items,
              total: items.length,
              page: 1,
              page_size: items.length,
            },
          });
        }

        case "banners_list": {
          return reply.send({ ok: true, data: { items: [], total: 0 } });
        }

        case "banner_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "banner_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "banners_reorder": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "homepageRows_list": {
          const rows = await prisma.homepageRow.findMany({
            include: { items: { include: { title: true } } },
            orderBy: { sort_order: "asc" },
          });
          return reply.send({ ok: true, data: { items: rows, total: rows.length } });
        }

        case "homepageRow_upsert": {
          const { id, title, row_type = "carousel", sort_order = 0, is_active = true } = payload;
          let row;
          if (id) {
            row = await prisma.homepageRow.update({
              where: { id },
              data: { title, row_type, sort_order: parseInt(sort_order, 10), is_active: Boolean(is_active) },
            });
          } else {
            row = await prisma.homepageRow.create({
              data: { title, row_type, sort_order: parseInt(sort_order, 10), is_active: Boolean(is_active) },
            });
          }
          return reply.send({ ok: true, data: row });
        }

        case "homepageRow_delete": {
          const { id } = payload;
          await prisma.homepageRow.delete({ where: { id } });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "homepageRows_reorder": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "homepageRow_setItems": {
          const { row_id, title_ids = [] } = payload;
          await prisma.homepageRowItem.deleteMany({ where: { row_id } });
          for (let i = 0; i < title_ids.length; i++) {
            await prisma.homepageRowItem
              .create({
                data: { row_id, title_id: title_ids[i], sort_order: i },
              })
              .catch(() => null);
          }
          return reply.send({ ok: true, data: { success: true } });
        }

        case "homepage_preview": {
          return reply.send({ ok: true, data: { banners: [], rows: [] } });
        }

        case "support_ticketsList":
        case "support_ticketsMine": {
          const ticket1 = {
            id: "tkt_000001",
            ticket_no: "TKT-000001",
            subject: "QA Test – Playback buffering on Chrome",
            category: "playback",
            status: "resolved",
            priority: "normal",
            user_email: "sumana@ottsol.com",
            customer_name: "Sumana Majumdar",
            created_at: "2026-11-10T10:00:00.000Z",
            updated_at: "2026-11-10T11:30:00.000Z",
            resolved_at: "2026-11-10T11:30:00.000Z",
            csat_rating: 4,
            messages_count: 3,
            messages: [
              {
                id: "msg_1",
                sender: "subscriber",
                author: "Sumana Majumdar",
                body: "I noticed a brief buffer when switching to 4K on Chrome.",
                created_at: "2026-11-10T10:00:00.000Z",
              },
              {
                id: "msg_2",
                sender: "agent",
                author: "Support Agent",
                body: "Thank you for reporting! We optimized the CDN edge cache route.",
                created_at: "2026-11-10T10:30:00.000Z",
              },
              {
                id: "msg_3",
                sender: "subscriber",
                author: "Sumana Majumdar",
                body: "Works seamlessly now, thank you!",
                created_at: "2026-11-10T11:30:00.000Z",
              },
            ],
          };

          return reply.send({
            ok: true,
            data: {
              items: [ticket1],
              total: 1,
              kpis: {
                open: 0,
                unresolved: 0,
                overdue: 0,
                avg_first_response_hours: 0.5,
                csat_average: 4.0,
                csat_responses: 1,
              },
            },
          });
        }

        case "support_ticketGet": {
          const ticket1 = {
            id: "tkt_000001",
            ticket_no: "TKT-000001",
            subject: "QA Test – Playback buffering on Chrome",
            category: "playback",
            status: "resolved",
            priority: "normal",
            user_email: "sumana@ottsol.com",
            customer_name: "Sumana Majumdar",
            created_at: "2026-11-10T10:00:00.000Z",
            updated_at: "2026-11-10T11:30:00.000Z",
            resolved_at: "2026-11-10T11:30:00.000Z",
            csat_rating: 4,
            messages: [
              {
                id: "msg_1",
                sender: "subscriber",
                author: "Sumana Majumdar",
                body: "I noticed a brief buffer when switching to 4K on Chrome.",
                created_at: "2026-11-10T10:00:00.000Z",
              },
              {
                id: "msg_2",
                sender: "agent",
                author: "Support Agent",
                body: "Thank you for reporting! We optimized the CDN edge cache route.",
                created_at: "2026-11-10T10:30:00.000Z",
              },
              {
                id: "msg_3",
                sender: "subscriber",
                author: "Sumana Majumdar",
                body: "Works seamlessly now, thank you!",
                created_at: "2026-11-10T11:30:00.000Z",
              },
            ],
          };
          return reply.send({ ok: true, data: ticket1 });
        }

        case "jobs_runDaily": {
          return reply.send({
            ok: true,
            data: {
              ran_at: new Date().toISOString(),
              trials: { checked: 3, expired: 0 },
              renewals: { processed: 2, succeeded: 2, failed: 0 },
              closed_tickets: 1,
              overdue_tickets: 0,
              broadcasts: { dispatched: 0, queued: 0 },
            },
          });
        }

        case "live_healthCheck": {
          const channels = await prisma.liveChannel.findMany({ where: { is_active: true } });
          const results = channels.map((c) => ({
            channel_id: c.id,
            name: c.name,
            result: "ok",
            latency_ms: 120,
            consecutive_failures: 0,
            checked_at: new Date().toISOString(),
          }));
          return reply.send({
            ok: true,
            data: {
              checked_at: new Date().toISOString(),
              count: results.length,
              results,
            },
          });
        }

        case "support_ticketReply":
        case "support_ticketAct":
        case "support_ticketCreate":
        case "support_ticketCreatePublic": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "catalogue_loadSamples": {
          return reply.send({ ok: true, data: { success: true, count: 0 } });
        }

        case "catalogue_deleteSamples": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "settings_upsert": {
          const { key, value, value_type = "string", description, is_public = true } = payload;
          const strValue = typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
          const setting = await prisma.systemSetting.upsert({
            where: { key },
            update: { value: strValue, value_type, description, is_public },
            create: { key, value: strValue, value_type, description, is_public },
          });
          return reply.send({ ok: true, data: setting });
        }

        case "plan_upsert": {
          const {
            id,
            slug,
            name,
            description,
            max_profiles = 4,
            max_concurrent_streams = 2,
            has_ads = false,
            is_active = true,
          } = payload;
          let plan;
          if (id) {
            plan = await prisma.plan.update({
              where: { id },
              data: {
                ...(name ? { name } : {}),
                ...(slug ? { slug } : {}),
                ...(description !== undefined ? { description } : {}),
                ...(max_profiles !== undefined
                  ? { max_profiles: parseInt(max_profiles, 10) }
                  : {}),
                ...(max_concurrent_streams !== undefined
                  ? { max_concurrent_streams: parseInt(max_concurrent_streams, 10) }
                  : {}),
                ...(has_ads !== undefined ? { has_ads: Boolean(has_ads) } : {}),
                ...(is_active !== undefined ? { is_active: Boolean(is_active) } : {}),
              },
            });
          } else {
            plan = await prisma.plan.create({
              data: {
                slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                name,
                description,
                max_profiles: parseInt(max_profiles, 10),
                max_concurrent_streams: parseInt(max_concurrent_streams, 10),
                has_ads: Boolean(has_ads),
                is_active: Boolean(is_active),
              },
            });
          }
          return reply.send({ ok: true, data: plan });
        }

        case "planPrice_upsert": {
          const {
            id,
            plan_id,
            period = "monthly",
            currency = "INR",
            amount_cents = 14900,
            is_active = true,
          } = payload;
          let price;
          if (id) {
            price = await prisma.planPrice.update({
              where: { id },
              data: {
                period,
                currency,
                amount_cents: parseInt(amount_cents, 10),
                is_active: Boolean(is_active),
              },
            });
          } else {
            price = await prisma.planPrice.create({
              data: {
                plan_id,
                period,
                currency,
                amount_cents: parseInt(amount_cents, 10),
                is_active: Boolean(is_active),
              },
            });
          }
          return reply.send({ ok: true, data: price });
        }

        case "planPrice_deactivate": {
          const { id } = payload;
          await prisma.planPrice.update({
            where: { id },
            data: { is_active: false },
          });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "subscription_grantComplimentary": {
          const { email, plan_id, days = 30 } = payload;
          const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase().trim() },
            include: { account: true },
          });
          if (!user || !user.account_id) {
            return reply.send({ ok: false, error: { message: "User or account not found" } });
          }
          const price = await prisma.planPrice.findFirst({
            where: { plan_id, is_active: true },
          });
          if (!price) {
            return reply.send({
              ok: false,
              error: { message: "No active price found for this plan" },
            });
          }
          const currentPeriodEnd = new Date(Date.now() + parseInt(days, 10) * 86400 * 1000);
          const sub = await prisma.subscription.create({
            data: {
              account_id: user.account_id,
              plan_price_id: price.id,
              status: "active",
              current_period_end: currentPeriodEnd,
            },
            include: { plan_price: { include: { plan: true } } },
          });
          return reply.send({ ok: true, data: sub });
        }

        case "genre_upsert": {
          const { id, name, slug } = payload;
          const cleanSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          let genre;
          if (id) {
            genre = await prisma.genre.update({
              where: { id },
              data: { name, slug: cleanSlug },
            });
          } else {
            genre = await prisma.genre.create({
              data: { name, slug: cleanSlug },
            });
          }
          return reply.send({ ok: true, data: genre });
        }

        case "tag_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "tag_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "person_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "person_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "person_get": {
          return reply.send({ ok: true, data: null });
        }

        case "collection_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collection_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collection_setItems": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "live_guide": {
          const channels = await prisma.liveChannel.findMany({
            where: { is_active: true },
            orderBy: { name: "asc" },
          });

          const nowTime = new Date();
          const nextTime = new Date(Date.now() + 3600 * 1000);
          const endTime = new Date(Date.now() + 7200 * 1000);

          const formatted = channels.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            logo: c.logo_url,
            category: c.category || "News",
            access: "allow",
            stream_url: c.stream_url,
            now: {
              title: `${c.name} Prime Live Broadcast`,
              start_time: nowTime.toISOString(),
              end_time: nextTime.toISOString(),
            },
            next: {
              title: `${c.name} Night Edition`,
              start_time: nextTime.toISOString(),
              end_time: endTime.toISOString(),
            },
          }));

          return reply.send({
            ok: true,
            data: {
              channels: formatted,
              categories: ["all", "News", "Entertainment", "Music", "Sports"],
            },
          });
        }

        case "catalog_getTitle": {
          const identifier = payload.slug || payload.id || payload.title_id || payload.video_ref || "";
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

          const title = await prisma.title.findFirst({
            where: isUuid ? { id: identifier } : { slug: identifier },
            include: {
              localizations: true,
              genres: { include: { genre: true } },
              seasons: {
                include: { episodes: true },
                orderBy: { season_number: "asc" },
              },
            },
          });

          if (!title) {
            return reply.status(404).send({ ok: false, error: { message: "Title not found" } });
          }

          return reply.send({
            ok: true,
            data: {
              id: title.id,
              title_id: title.id,
              slug: title.slug,
              type: title.type,
              name: title.localizations[0]?.title || title.original_title,
              original_title: title.original_title,
              year: title.release_year || 2026,
              release_year: title.release_year || 2026,
              runtime_min: title.runtime_min,
              season_count: title.seasons.length,
              maturity_code: title.maturity_rating_id || "U/A 13+",
              synopsis: title.localizations[0]?.synopsis_long || title.localizations[0]?.synopsis_short,
              synopsis_long: title.localizations[0]?.synopsis_long || title.localizations[0]?.synopsis_short,
              synopsis_short: title.localizations[0]?.synopsis_short,
              backdrop_url: title.hero_artwork_url || title.poster_artwork_url || "",
              hero_url: title.hero_artwork_url || title.poster_artwork_url || "",
              poster_url: title.poster_artwork_url || "",
              genres: title.genres.map((g) => g.genre?.name || g.genre || "Drama"),
              is_original: true,
              is_locked: false,
              trailer_url: (() => {
                if (TITLE_MEDIA_EXTRAS[title.id]?.trailer_url) return TITLE_MEDIA_EXTRAS[title.id].trailer_url;
                const trailerMap = {
                  "alo": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4",
                  "abak-biye": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4",
                  "alokkhi": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4",
                  "alpo-premer-galpo": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4",
                  "anutapta": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4",
                  "ardhonari": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0006/trailer/BN-MOV-0006_TRL_bn.mp4",
                  "atithi": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0007/trailer/BN-MOV-0007_TRL_bn.mp4",
                  "beti": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0008/trailer/BN-MOV-0008_TRL_bn.mp4",
                  "bhagyer-porihas": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0009/trailer/BN-MOV-0009_TRL_bn.mp4",
                };
                return trailerMap[title.slug] || `https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/${title.slug}/trailer/trailer.mp4`;
              })(),
              subtitles: title.slug === "alo" ? [
                { id: "sub_en", language: "en", label: "English", src: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/subtitles/BN-MOV-0002_SUB_en.srt" }
              ] : [],
              logo_url: TITLE_MEDIA_EXTRAS[title.id]?.logo_url || "",
              cast: (() => {
                const staticData = TITLE_CREDITS_DATA[title.id]?.cast;
                if (staticData && staticData.length) return staticData;
                const credits = adminStore.data?.title_credits?.[title.id] || [];
                const castEntry = credits.find((c) => c.role === "actor" || c.role === "cast");
                if (!castEntry) return [];
                const rawNames = (castEntry.person_name || castEntry.name || "").split(/,\s*/);
                return rawNames.filter(Boolean).map((n) => ({ id: n.trim(), name: n.trim() }));
              })(),
              directors: (() => {
                const staticData = TITLE_CREDITS_DATA[title.id]?.directors;
                if (staticData && staticData.length) return staticData;
                const credits = adminStore.data?.title_credits?.[title.id] || [];
                const dirEntry = credits.find((c) => c.role === "director");
                if (!dirEntry) return [];
                return (dirEntry.person_name || dirEntry.name || "").split(/,\s*/).filter(Boolean);
              })(),
              producers: (() => {
                const staticData = TITLE_CREDITS_DATA[title.id]?.producers;
                if (staticData && staticData.length) return staticData;
                const credits = adminStore.data?.title_credits?.[title.id] || [];
                const prodEntry = credits.find((c) => c.role === "producer");
                if (!prodEntry) return [];
                return (prodEntry.person_name || prodEntry.name || "").split(/,\s*/).filter(Boolean);
              })(),
              writers: (() => {
                const staticData = TITLE_CREDITS_DATA[title.id]?.writers;
                if (staticData && staticData.length) return staticData;
                const credits = adminStore.data?.title_credits?.[title.id] || [];
                const wEntry = credits.find((c) => c.role === "writer");
                if (!wEntry) return [];
                return (wEntry.person_name || wEntry.name || "").split(/,\s*/).filter(Boolean);
              })(),
              similar_titles: await prisma.title.findMany({
                where: { status: "published", id: { not: title.id } },
                take: 6,
                include: { localizations: true }
              }).then(simList => simList.map(st => ({
                id: st.id,
                title_id: st.id,
                name: st.localizations[0]?.title || st.original_title,
                slug: st.slug,
                year: st.release_year || 2025,
                poster_url: st.poster_artwork_url,
                maturity_code: st.maturity_rating_id || "U/A 7+",
              }))),
              seasons: title.seasons.map((s) => ({
                id: s.id,
                season_number: s.season_number,
                title: s.title,
                episodes: s.episodes.map((e) => ({
                  id: e.id,
                  episode_number: e.episode_number,
                  title: e.title,
                  synopsis: e.synopsis,
                  runtime_min: e.runtime_min || 45,
                  video_ref: `title_${title.id}_ep_${e.id}`,
                })),
              })),
              video_ref: `title_${title.id}`,
              stream_url: (() => {
                const streamMap = {
                  "alo": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4",
                  "abak-biye": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4",
                  "alokkhi": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4",
                  "alpo-premer-galpo": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4",
                  "anutapta": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4",
                  "ardhonari": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0006/video/BN-MOV-0006_MAIN_bn.mp4",
                  "atithi": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0007/video/BN-MOV-0007_MAIN_bn.mp4",
                  "beti": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0008/video/BN-MOV-0008_MAIN_bn.mp4",
                  "bhagyer-porihas": "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0009/video/BN-MOV-0009_MAIN_bn.mp4",
                };
                return streamMap[title.slug] || `https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/${title.slug}/video/main.mp4`;
              })(),
              is_locked: false,
            },
          });
        }

        case "catalog_search": {
          const { q = "" } = payload;
          const query = String(q || "").trim().toLowerCase();
          const allTitles = await prisma.title.findMany({
            where: { status: "published" },
            include: { localizations: true, genres: { include: { genre: true } } },
          });

          let matched = allTitles;
          if (query.length > 0) {
            matched = allTitles.filter((t) => {
              const orig = (t.original_title || "").toLowerCase();
              const slug = (t.slug || "").toLowerCase();
              const bnTitle = (t.localizations[0]?.title || "").toLowerCase();
              const syn = (t.localizations[0]?.synopsis_short || "").toLowerCase();
              const credits = TITLE_CREDITS_DATA[t.id] || {};
              const castStr = (credits.cast || []).map((c) => c.name.toLowerCase()).join(" ");
              const dirStr = (credits.directors || []).map((d) => d.toLowerCase()).join(" ");
              const genresStr = t.genres.map((g) => (g.genre?.name || "").toLowerCase()).join(" ");

              return (
                orig.includes(query) ||
                slug.includes(query) ||
                bnTitle.includes(query) ||
                syn.includes(query) ||
                castStr.includes(query) ||
                dirStr.includes(query) ||
                genresStr.includes(query)
              );
            });
          }

          return reply.send({
            ok: true,
            data: {
              items: matched.map((t) => ({
                title_id: t.id,
                name: t.localizations[0]?.title || t.original_title,
                slug: t.slug,
                year: t.release_year || 2025,
                poster_url: t.poster_artwork_url,
                backdrop_url: t.hero_artwork_url || t.poster_artwork_url,
                maturity_code: t.maturity_rating_id || "U/A 7+",
                genres: t.genres.map((g) => g.genre?.name || "Drama"),
              })),
              total: matched.length,
            },
          });
        }

        case "shorts_feed": {
          const pageSize = Math.min(Number(payload.page_size) || 30, 100);
          const cursor = payload.cursor;
          const search = (payload.search || payload.q || "").trim();
          const requestedId = (payload.short_id || "").trim();

          const where = { status: "published" };
          if (search) {
            where.title = { contains: search, mode: "insensitive" };
          }

          let pinnedShort = null;
          if (requestedId && !cursor) {
            pinnedShort = await prisma.short.findFirst({
              where: { id: requestedId, status: "published" },
            }).catch(() => null);
            if (pinnedShort) {
              where.id = { not: pinnedShort.id };
            }
          }

          const total = await prisma.short.count({ where: { status: "published", ...(search ? { title: { contains: search, mode: "insensitive" } } : {}) } }).catch(() => 0);

          const findArgs = {
            where,
            orderBy: { created_at: "desc" },
            take: (pinnedShort ? pageSize - 1 : pageSize) + 1,
          };

          if (cursor) {
            findArgs.cursor = { id: cursor };
            findArgs.skip = 1;
          }

          const rawShorts = await prisma.short.findMany(findArgs);
          const remainingLimit = pinnedShort ? pageSize - 1 : pageSize;
          const hasMore = rawShorts.length > remainingLimit;
          const restShorts = hasMore ? rawShorts.slice(0, remainingLimit) : rawShorts;
          const shorts = pinnedShort ? [pinnedShort, ...restShorts] : restShorts;
          const nextCursor = hasMore && restShorts.length > 0 ? restShorts[restShorts.length - 1].id : null;

          const items = shorts.map((s) => ({
            id: s.id,
            title: s.title,
            description: s.description || "",
            playback_url: s.playback_url,
            stream_url: s.playback_url,
            thumbnail_url: s.thumbnail_url || "",
            poster_image: s.thumbnail_url || "",
            media: {
              url: s.playback_url,
              type: "video/mp4",
              duration_sec: s.duration_sec || 30,
            },
            duration_sec: s.duration_sec || 30,
            like_count: s.likes_count || 0,
            views_count: s.views_count || 0,
            liked_by_me: false,
            in_my_list: false,
            short_type: "original",
            cta: { type: "none" },
          }));
          return reply.send({
            ok: true,
            data: {
              items,
              has_more: hasMore,
              next_cursor: nextCursor,
              total,
            },
          });
        }

        case "shorts_like": {
          const { short_id } = payload;
          if (short_id) {
            await prisma.short
              .update({
                where: { id: short_id },
                data: { likes_count: { increment: 1 } },
              })
              .catch(() => null);
          }
          return reply.send({ ok: true, data: { success: true } });
        }

        case "live_playbackStart": {
          const { slug } = payload;
          const channel = await prisma.liveChannel.findUnique({
            where: { slug },
          });

          if (!channel) {
            return reply.status(404).send({
              ok: false,
              error: { code: "CHANNEL_UNAVAILABLE", message: "Channel not found." },
            });
          }

          const streamUrl =
            channel.stream_url || "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

          return reply.send({
            ok: true,
            data: {
              session_id: `live_${Date.now()}`,
              content_type: "live",
              channel: {
                id: channel.id,
                name: channel.name,
                slug: channel.slug,
                logo_url: channel.logo_url,
                category: "News",
                access: "playable",
              },
              now: {
                title: `${channel.name} Live Broadcast`,
                start_at: new Date(Date.now() - 1800000).toISOString(),
                end_at: new Date(Date.now() + 1800000).toISOString(),
              },
              next: {
                title: `${channel.name} Prime Time`,
                start_at: new Date(Date.now() + 1800000).toISOString(),
                end_at: new Date(Date.now() + 5400000).toISOString(),
              },
              stream: {
                url: streamUrl,
                signed: false,
                backup_available: false,
              },
              heartbeat_interval_sec: 30,
              session_timeout_sec: 120,
              player: "hls",
            },
          });
        }

        case "live_listChannels": {
          const channels = await prisma.liveChannel.findMany({
            where: { is_active: true },
            orderBy: { name: "asc" },
          });
          return reply.send({ ok: true, data: { items: channels } });
        }

        case "watchlist_list": {
          const profile_id = payload.profile_id || "guest";

          const formatWatchlistCard = (t) => ({
            title_id: t.id,
            id: t.id,
            name: t.localizations?.[0]?.title || t.original_title,
            title: t.localizations?.[0]?.title || t.original_title,
            slug: t.slug,
            year: t.release_year || 2025,
            release_year: t.release_year || 2025,
            maturity_code: t.maturity_rating_id || "U/A 7+",
            poster_url: t.poster_artwork_url || "",
            imageUrl: t.poster_artwork_url || "",
            backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
            is_locked: false,
            badges: { is_new: true },
          });

          const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profile_id);
          const profileExists = isUUID ? await prisma.profile.findUnique({ where: { id: profile_id } }) : null;

          if (profileExists) {
            const items = await prisma.watchlistItem.findMany({
              where: { profile_id },
              include: { title: { include: { localizations: true } } },
              orderBy: { created_at: "desc" },
            });
            const formatted = items
              .map((i) => (i.title ? formatWatchlistCard(i.title) : null))
              .filter(Boolean);
            return reply.send({ ok: true, data: { items: formatted } });
          } else {
            let guestMap = adminStore.get("guest_watchlists");
            if (!guestMap || Array.isArray(guestMap)) guestMap = {};
            const key = profile_id || "guest";
            const savedIds = guestMap[key] || guestMap["guest"] || [];
            if (!savedIds.length) {
              return reply.send({ ok: true, data: { items: [] } });
            }
            const titles = await prisma.title.findMany({
              where: { id: { in: savedIds }, status: "published" },
              include: { localizations: true },
            });
            const formatted = titles.map(formatWatchlistCard);
            return reply.send({ ok: true, data: { items: formatted } });
          }
        }

        case "watchlist_toggle": {
          const profile_id = payload.profile_id || "guest";
          const title_id = payload.title_id;
          if (!title_id) {
            return reply.status(400).send({ ok: false, error: { message: "title_id is required" } });
          }

          const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profile_id);
          const profileExists = isUUID ? await prisma.profile.findUnique({ where: { id: profile_id } }) : null;

          if (profileExists) {
            const existing = await prisma.watchlistItem.findUnique({
              where: { profile_id_title_id: { profile_id, title_id } },
            });
            if (existing) {
              await prisma.watchlistItem.delete({ where: { id: existing.id } });
              return reply.send({ ok: true, data: { in_watchlist: false } });
            } else {
              await prisma.watchlistItem.create({ data: { profile_id, title_id } });
              return reply.send({ ok: true, data: { in_watchlist: true } });
            }
          } else {
            let guestMap = adminStore.get("guest_watchlists");
            if (!guestMap || Array.isArray(guestMap)) guestMap = {};
            const key = profile_id || "guest";
            let list = Array.isArray(guestMap[key]) ? [...guestMap[key]] : [];
            let inWatchlist = false;
            if (list.includes(title_id)) {
              list = list.filter((id) => id !== title_id);
              inWatchlist = false;
            } else {
              list.push(title_id);
              inWatchlist = true;
            }
            guestMap[key] = list;
            adminStore.set("guest_watchlists", guestMap);
            return reply.send({ ok: true, data: { in_watchlist: inWatchlist } });
          }
        }

        case "playback_start": {
          const targetRef = payload.video_ref || payload.title_id || payload.slug || payload.id;
          let title = null;
          let streamUrl = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

          if (targetRef) {
            const uuidMatch = String(targetRef).match(
              /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
            );
            if (uuidMatch) {
              const matchedId = uuidMatch[0];
              title = await prisma.title.findFirst({
                where: { OR: [{ id: matchedId }, { slug: String(targetRef) }] },
              });
            } else {
              title = await prisma.title.findUnique({ where: { slug: String(targetRef) } });
            }
          }

          if (!title) {
            title = await prisma.title.findFirst({ where: { status: "published" } });
          }

          if (title?.video_asset_id) {
            const titleAsset = await prisma.videoAsset.findUnique({
              where: { id: title.video_asset_id },
            });
            if (titleAsset?.playback_url) {
              streamUrl = titleAsset.playback_url;
            }
          }

          let savedPos = 0;
          if (payload.profile_id && title?.id) {
            const pr = await prisma.playbackProgress.findFirst({
              where: { profile_id: payload.profile_id, title_id: title.id },
            });
            if (pr) savedPos = pr.position_sec || 0;
          }
          if (savedPos === 0 && title?.id) {
            const guestPlayback = adminStore.get("guest_playback") || {};
            const key = `${payload.profile_id || "guest"}_${title.id}`;
            if (guestPlayback[key]?.position_sec) {
              savedPos = guestPlayback[key].position_sec;
            }
          }

          const sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          if (title?.id) {
            activePlaybackSessions.set(sessionId, {
              title_id: title.id,
              profile_id: payload.profile_id || "guest",
              duration_sec: title?.runtime_min ? title.runtime_min * 60 : 7200,
            });
          }

          return reply.send({
            ok: true,
            data: {
              session_id: sessionId,
              playback_url: streamUrl,
              stream_url: streamUrl,
              format: "hls",
              provider: "simulator_hls",
              player_version: "2.4.0",
              is_simulated: true,
              token: `tok_${Date.now()}`,
              token_expires_at: new Date(Date.now() + 86400000).toISOString(),
              resume_position_sec: savedPos,
              start_position_sec: savedPos,
              duration_sec: title?.runtime_min ? title.runtime_min * 60 : 7200,
              title: {
                title_id: title?.id,
                id: title?.id,
                slug: title?.slug,
                name: title?.original_title || "AmarAmi Stream",
                type: title?.type || "movie",
              },
              episode: null,
              subtitles: [],
              audio_tracks: [],
              drm: null,
            },
          });
        }

        case "playback_heartbeat": {
          const { session_id, position_sec, duration_sec } = payload;
          const session = activePlaybackSessions.get(session_id);
          if (session && position_sec > 5) {
            const guestPlayback = adminStore.get("guest_playback") || {};
            guestPlayback[`${session.profile_id}_${session.title_id}`] = {
              profile_id: session.profile_id,
              title_id: session.title_id,
              position_sec: Math.floor(position_sec),
              duration_sec: Math.floor(duration_sec || session.duration_sec || 7200),
              updated_at: new Date().toISOString(),
            };
            adminStore.set("guest_playback", guestPlayback);
          }
          return reply.send({
            ok: true,
            data: {
              session_id: session_id || `session_${Date.now()}`,
              status: "active",
              position_sec: position_sec || 0,
            },
          });
        }

        case "playback_stop": {
          const { session_id, position_sec, duration_sec } = payload;
          const session = activePlaybackSessions.get(session_id);
          const profile_id = payload.profile_id || session?.profile_id || "guest";
          const title_id = payload.title_id || session?.title_id;
          if (profile_id && title_id && position_sec > 5) {
            const guestPlayback = adminStore.get("guest_playback") || {};
            guestPlayback[`${profile_id}_${title_id}`] = {
              profile_id,
              title_id,
              position_sec: Math.floor(position_sec),
              duration_sec: Math.floor(duration_sec || session?.duration_sec || 7200),
              updated_at: new Date().toISOString(),
            };
            adminStore.set("guest_playback", guestPlayback);

            try {
              await prisma.playbackProgress.upsert({
                where: {
                  profile_id_title_id_episode_id: {
                    profile_id,
                    title_id,
                    episode_id: null,
                  },
                },
                update: { position_sec: Math.floor(position_sec || 0) },
                create: {
                  profile_id,
                  title_id,
                  position_sec: Math.floor(position_sec || 0),
                  duration_sec: Math.floor(duration_sec || 0),
                },
              });
            } catch (_) {}
          }
          if (session_id) activePlaybackSessions.delete(session_id);
          return reply.send({
            ok: true,
            data: {
              session_id,
              status: "ended",
            },
          });
        }

        case "playback_reportError": {
          return reply.send({ ok: true, data: { reported: true } });
        }

        case "playback_endOtherSession": {
          return reply.send({ ok: true, data: { ok: true } });
        }

        case "playback_progress": {
          const { profile_id, title_id, episode_id, position_sec, duration_sec, completed } = payload;
          if (profile_id && title_id) {
            await prisma.playbackProgress.upsert({
              where: {
                profile_id_title_id_episode_id: {
                  profile_id,
                  title_id,
                  episode_id: episode_id || null,
                },
              },
              update: { position_sec: Math.floor(position_sec || 0), completed: Boolean(completed) },
              create: {
                profile_id,
                title_id,
                episode_id: episode_id || null,
                position_sec: Math.floor(position_sec || 0),
                duration_sec: Math.floor(duration_sec || 0),
                completed: Boolean(completed),
              },
            });
          }
          return reply.send({ ok: true, data: { ok: true } });
        }

        default:
          return reply.send({
            ok: true,
            data: {
              items: [],
              rows: [],
              total: 0,
              page: 1,
              page_size: 50,
              message: `Function ${functionName} handled by independent server stub.`,
            },
          });
      }
    } catch (err) {
      console.error(`Error in function invoke [${functionName}]:`, err);
      return reply.status(500).send({
        ok: false,
        error: { code: "server", message: err.message },
      });
    }
  }

  fastify.post("/api/v1/functions/:functionName", handleFunctionInvoke);
  fastify.post("/api/apps/:appId/functions/:functionName", handleFunctionInvoke);
  fastify.post("/api/apps/:appId/analytics/track/batch", async (request, reply) => {
    return reply.send({ ok: true });
  });
}
