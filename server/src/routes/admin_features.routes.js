import crypto from "crypto";
import bcrypt from "bcryptjs";
import { FREE_ACCESS } from "../lib/access.js";
import { prisma } from "../lib/prisma.js";
import { RATINGS } from "../lib/maturity.js";
import { adminStore } from "../lib/adminStore.js";
import { saveMeta } from "../lib/storeMeta.js";
import { isAuthorizedSuperAdmin, isSuperAdminEmail } from "../lib/auth.js";

const ADMIN_ONLY_FUNCTIONS = new Set([
  "admin_users_list",
  "admin_user_setSuperAdmin",
  "artwork_create",
  "artwork_setPrimary",
  "artwork_delete",
  "market_upsert",
  "taxRule_upsert",
  "roles_list",
  "role_get",
  "role_create",
  "role_update",
  "role_delete",
  "staff_list",
  "staff_assignRoles",
  "staff_setStatus",
  "subscriber_action",
  "accountNote_add",
  "coupons_list",
  "coupon_upsert",
  "coupon_deactivate",
  "coupons_bulkGenerate",
  "coupon_redemptions",
  "campaigns_list",
  "campaign_upsert",
  "campaign_changeStatus",
  "refund_approve",
  "refund_reject",
  "export_create",
  "support_cannedReplies",
  "contentRequests_admin",
  "help_admin",
  "notificationTemplates",
  "broadcasts",
  "featureFlags_list",
  "featureFlag_upsert",
  "providerConfig_update",
  "devMailbox_list",
  "integration_listEvents",
  "integration_replayEvent",
  "simulator_emitTestEvent",
  "audit_list",
  "i18n_admin",
  "i18n_generateDrafts",
  "devViewAs_set",
  "subscription_devAction",
  "system_seedDefaults",
  "billing_seedDefaults",
  "authz_bootstrap",
]);

/** Billing help only makes sense while plans are sold. */
const publicHelpCategories = () =>
  (adminStore.get("help_categories") || []).filter(
    (row) => row.is_published !== false && !(FREE_ACCESS && /billing/i.test(row.slug)),
  );
const publicHelpArticles = () => {
  const open = new Set(publicHelpCategories().map((row) => row.id));
  return (adminStore.get("help_articles") || []).filter((row) => row.is_published && open.has(row.category_id));
};

/** Wrong PIN tries per profile: five in a row lock it for 15 minutes. */
const pinAttempts = new Map();

export async function handleAdminFeatureInvoke(functionName, payload, request, reply) {
  const requiresSuperAdmin =
    functionName.startsWith("admin_") || ADMIN_ONLY_FUNCTIONS.has(functionName);
  if (requiresSuperAdmin && !(await isAuthorizedSuperAdmin(request?.user))) {
    return reply.status(403).send({
      ok: false,
      error: { code: "forbidden", message: "Super admin access required." },
    });
  }
  const actorEmail = request?.user?.email || "system@amaarami.com";

  switch (functionName) {
    case "admin_users_list": {
      const search = String(payload?.search || "").trim().toLowerCase();
      const users = await prisma.user.findMany({
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          email: true,
          role: true,
          user_type: true,
          status: true,
          country: true,
          last_login_at: true,
          created_at: true,
        },
      });
      const items = users
        .filter((u) => !search || u.email.toLowerCase().includes(search))
        .map((u) => {
          const isPrimary = isSuperAdminEmail(u.email);
          const isSuperAdmin =
            isPrimary || (u.status === "active" && u.role === "admin" && u.user_type === "staff");
          return {
            ...u,
            is_primary_super_admin: isPrimary,
            is_super_admin: isSuperAdmin,
          };
        });
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "admin_user_setSuperAdmin": {
      const { user_id, make_super_admin } = payload || {};
      if (!user_id) {
        return reply.status(400).send({ ok: false, error: { message: "user_id is required" } });
      }
      const target = await prisma.user.findUnique({ where: { id: user_id } });
      if (!target) {
        return reply.status(404).send({ ok: false, error: { message: "User not found" } });
      }
      if (isSuperAdminEmail(target.email) && !make_super_admin) {
        return reply.status(400).send({
          ok: false,
          error: { message: "Primary super admin cannot be demoted." },
        });
      }
      const updated = await prisma.user.update({
        where: { id: user_id },
        data: {
          role: make_super_admin ? "admin" : "subscriber",
          user_type: make_super_admin ? "staff" : "subscriber",
        },
        select: { id: true, email: true, role: true, user_type: true, status: true },
      });
      adminStore.addAudit(
        actorEmail,
        make_super_admin ? "users.make_super_admin" : "users.remove_super_admin",
        "users",
        { target_email: target.email },
      );
      return reply.send({ ok: true, data: updated });
    }
    /* ==========================================
     * 0. ARTWORK & POSTERS / HERO BANNERS
     * ========================================== */
    case "artwork_list": {
      const { owner_type, owner_id } = payload;
      let artworks = adminStore.get("artworks") || [];
      if (owner_type && owner_id) {
        artworks = artworks.filter((a) => a.owner_type === owner_type && a.owner_id === owner_id);
      }
      return reply.send({ ok: true, data: { items: artworks, total: artworks.length } });
    }

    case "artwork_create": {
      const artworks = [...(adminStore.get("artworks") || [])];
      const newArtwork = {
        id: `art_${crypto.randomUUID().slice(0, 8)}`,
        owner_type: payload.owner_type || "title",
        owner_id: payload.owner_id,
        artwork_type: payload.artwork_type || "poster",
        language_code: payload.language_code || "",
        image_key: payload.image_key,
        image_url: payload.image_url,
        width: payload.width || 0,
        height: payload.height || 0,
        is_primary: Boolean(payload.is_primary),
        created_at: new Date().toISOString(),
      };

      if (newArtwork.is_primary) {
        artworks.forEach((a) => {
          if (a.owner_type === newArtwork.owner_type && a.owner_id === newArtwork.owner_id && a.artwork_type === newArtwork.artwork_type) {
            a.is_primary = false;
          }
        });
      }

      artworks.push(newArtwork);
      adminStore.set("artworks", artworks);

      // If owner is title, update the title's primary artwork URLs in Neon DB
      if (newArtwork.owner_type === "title" && newArtwork.owner_id) {
        const updateData = {};
        if (newArtwork.artwork_type === "poster") updateData.poster_artwork_url = newArtwork.image_url;
        if (newArtwork.artwork_type === "hero") updateData.hero_artwork_url = newArtwork.image_url;
        if (newArtwork.artwork_type === "thumbnail") updateData.thumbnail_artwork_url = newArtwork.image_url;

        if (Object.keys(updateData).length > 0) {
          await prisma.title.update({
            where: { id: newArtwork.owner_id },
            data: updateData,
          }).catch((e) => console.warn("[Artwork title update error]", e.message));
        }
      }

      adminStore.addAudit(actorEmail, "artwork.create", "catalogue", newArtwork);
      return reply.send({ ok: true, data: newArtwork });
    }

    case "artwork_setPrimary": {
      const artworks = [...(adminStore.get("artworks") || [])];
      const item = artworks.find((a) => a.id === payload.id);
      if (item) {
        artworks.forEach((a) => {
          if (a.owner_type === item.owner_type && a.owner_id === item.owner_id && a.artwork_type === item.artwork_type) {
            a.is_primary = (a.id === item.id);
          }
        });
        adminStore.set("artworks", artworks);

        if (item.owner_type === "title" && item.owner_id) {
          const updateData = {};
          if (item.artwork_type === "poster") updateData.poster_artwork_url = item.image_url;
          if (item.artwork_type === "hero") updateData.hero_artwork_url = item.image_url;
          if (item.artwork_type === "thumbnail") updateData.thumbnail_artwork_url = item.image_url;

          if (Object.keys(updateData).length > 0) {
            await prisma.title.update({
              where: { id: item.owner_id },
              data: updateData,
            }).catch(() => null);
          }
        }
      }
      return reply.send({ ok: true, data: item || { id: payload.id } });
    }

    case "artwork_delete": {
      let artworks = adminStore.get("artworks") || [];
      artworks = artworks.filter((a) => a.id !== payload.id);
      adminStore.set("artworks", artworks);
      return reply.send({ ok: true, data: { id: payload.id, deleted: true } });
    }

    /* ==========================================
     * 1. MARKETS & SETTINGS
     * ========================================== */
    case "markets_list": {
      const items = adminStore.get("markets");
      return reply.send({
        ok: true,
        data: {
          items,
          total: items.length,
          billing_entities: [
            { id: "be_india", name: "AmarAmi India Media Pvt Ltd", country: "IN", currency: "INR" },
            { id: "be_global", name: "AmarAmi Global Entertainment Ltd", country: "US", currency: "USD" },
            { id: "be_uk", name: "AmarAmi UK Operations Ltd", country: "GB", currency: "GBP" },
          ],
        },
      });
    }

    case "market_upsert": {
      const markets = [...adminStore.get("markets")];
      let item = payload.id ? markets.find((m) => m.id === payload.id || m.code === payload.code) : null;
      if (item) {
        Object.assign(item, payload);
      } else {
        item = {
          id: `mkt_${(payload.code || crypto.randomUUID().slice(0, 4)).toLowerCase()}`,
          code: (payload.code || "GLOBAL").toUpperCase(),
          name: payload.name || "New Market",
          currency: (payload.currency || "USD").toUpperCase(),
          billing_entity_id: payload.billing_entity_id || "be_india",
          countries: Array.isArray(payload.countries) ? payload.countries : [],
          is_default: Boolean(payload.is_default),
          is_active: payload.is_active !== false,
          sort_order: Number(payload.sort_order || 0),
        };
        markets.push(item);
      }
      adminStore.set("markets", markets);
      adminStore.addAudit(actorEmail, "market.upsert", "markets", { code: item.code, name: item.name });
      return reply.send({ ok: true, data: item });
    }

    case "market_resolveForCountry": {
      const country = (payload.country || "IN").toUpperCase();
      const markets = adminStore.get("markets");
      const matched = markets.find((m) => m.is_active && m.countries.includes(country)) ||
                      markets.find((m) => m.is_default) ||
                      markets[0];
      return reply.send({ ok: true, data: { country, market: matched } });
    }

    case "taxRules_list": {
      const items = adminStore.get("tax_rules");
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "taxRule_upsert": {
      const rules = [...adminStore.get("tax_rules")];
      let rule = payload.id ? rules.find((r) => r.id === payload.id) : null;
      if (rule) {
        Object.assign(rule, payload);
      } else {
        rule = {
          id: `tax_${crypto.randomUUID().slice(0, 6)}`,
          country_code: (payload.country_code || "IN").toUpperCase(),
          market_code: (payload.market_code || "IN").toUpperCase(),
          name: payload.name || "Sales Tax",
          rate_percent: Number(payload.rate_percent || 0),
          is_inclusive: Boolean(payload.is_inclusive),
          tax_type: payload.tax_type || "GST",
        };
        rules.push(rule);
      }
      adminStore.set("tax_rules", rules);
      adminStore.addAudit(actorEmail, "tax_rule.upsert", "monetisation", rule);
      return reply.send({ ok: true, data: rule });
    }

    case "ratings_list": {
      return reply.send({ ok: true, data: { items: RATINGS, total: RATINGS.length } });
    }

    /* ==========================================
     * 2. STAFF & ROLES
     * ========================================== */
    case "roles_list": {
      const items = adminStore.get("roles");
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "role_get": {
      const roles = adminStore.get("roles");
      const role = roles.find((r) => r.id === payload.id || r.slug === payload.id);
      if (!role) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Role not found" } });
      }
      return reply.send({ ok: true, data: role });
    }

    case "role_create": {
      const roles = [...adminStore.get("roles")];
      const name = String(payload.name || "").trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const newRole = {
        id: `role_${slug}`,
        name,
        slug,
        description: payload.description || "",
        is_system: false,
        user_count: 0,
        permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
      };
      roles.push(newRole);
      adminStore.set("roles", roles);
      adminStore.addAudit(actorEmail, "role.create", "staff_roles", { name, slug });
      return reply.send({ ok: true, data: newRole });
    }

    case "role_update": {
      const roles = [...adminStore.get("roles")];
      const role = roles.find((r) => r.id === payload.id);
      if (!role) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Role not found" } });
      }
      if (role.is_system && role.slug === "super_admin") {
        return reply.status(400).send({ ok: false, error: { code: "conflict", message: "Cannot edit Super Admin system role" } });
      }
      if (payload.name) role.name = payload.name;
      if (payload.description !== undefined) role.description = payload.description;
      if (Array.isArray(payload.permissions)) role.permissions = payload.permissions;
      adminStore.set("roles", roles);
      adminStore.addAudit(actorEmail, "role.update", "staff_roles", { id: role.id, name: role.name });
      return reply.send({ ok: true, data: role });
    }

    case "role_delete": {
      let roles = [...adminStore.get("roles")];
      const role = roles.find((r) => r.id === payload.id);
      if (role?.is_system) {
        return reply.status(400).send({ ok: false, error: { code: "conflict", message: "System roles cannot be deleted" } });
      }
      roles = roles.filter((r) => r.id !== payload.id);
      adminStore.set("roles", roles);
      adminStore.addAudit(actorEmail, "role.delete", "staff_roles", { id: payload.id });
      return reply.send({ ok: true, data: { id: payload.id } });
    }

    case "staff_list": {
      const staffUsers = await prisma.user.findMany({
        where: { role: "admin" },
        select: { id: true, email: true, created_at: true, status: true },
      });
      const assignments = adminStore.get("staff_assignments") || {};
      const items = staffUsers.map((u) => {
        const assigned = assignments[u.id] || { role_name: "Super Admin", status: u.status || "active" };
        return {
          id: u.id,
          email: u.email,
          role: assigned.role_name || "Super Admin",
          status: assigned.status || "active",
          last_sign_in: new Date().toISOString(),
        };
      });
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "staff_assignRoles": {
      const { user_id, staff_role_ids, email } = payload;
      const assignments = { ...(adminStore.get("staff_assignments") || {}) };
      const roles = adminStore.get("roles");
      const matchedRole = roles.find((r) => (staff_role_ids || []).includes(r.id)) || roles[0];
      assignments[user_id] = {
        role_id: matchedRole.id,
        role_name: matchedRole.name,
        status: "active",
        updated_at: new Date().toISOString(),
      };
      adminStore.set("staff_assignments", assignments);
      adminStore.addAudit(actorEmail, "staff.assign_roles", "staff_roles", { user_id, email, role: matchedRole.name });
      return reply.send({ ok: true, data: { user_id, roles: [matchedRole], status: "active" } });
    }

    case "staff_setStatus": {
      const { user_id, status } = payload;
      const assignments = { ...(adminStore.get("staff_assignments") || {}) };
      if (!assignments[user_id]) assignments[user_id] = { role_name: "Super Admin" };
      assignments[user_id].status = status;
      adminStore.set("staff_assignments", assignments);
      adminStore.addAudit(actorEmail, "staff.set_status", "staff_roles", { user_id, status });
      return reply.send({ ok: true, data: { user_id, status } });
    }

    /* ==========================================
     * 3. SUBSCRIBERS, PROFILES & DEVICES
     * ========================================== */
    /* ==========================================
     * 4. MONETISATION: COUPONS, CAMPAIGNS, REFUNDS
     * ========================================== */
    case "coupons_list": {
      const items = adminStore.get("coupons") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "coupon_upsert": {
      const coupons = [...(adminStore.get("coupons") || [])];
      let item = payload.id ? coupons.find((c) => c.id === payload.id || c.code === payload.code) : null;
      if (item) {
        Object.assign(item, payload);
      } else {
        item = {
          id: `cpn_${crypto.randomUUID().slice(0, 6)}`,
          code: String(payload.code || "").toUpperCase(),
          description: payload.description || "",
          discount_type: payload.discount_type || "percent",
          discount_value: Number(payload.discount_value || 0),
          max_redemptions: Number(payload.max_redemptions || 1000),
          redemptions_count: 0,
          expires_at: payload.expires_at || "2027-12-31T23:59:59Z",
          is_active: payload.is_active !== false,
          applicable_plan_ids: Array.isArray(payload.applicable_plan_ids) ? payload.applicable_plan_ids : [],
        };
        coupons.push(item);
      }
      adminStore.set("coupons", coupons);
      adminStore.addAudit(actorEmail, "coupon.upsert", "coupons", { code: item.code });
      return reply.send({ ok: true, data: item });
    }

    case "coupon_deactivate": {
      const coupons = [...(adminStore.get("coupons") || [])];
      const item = coupons.find((c) => c.id === payload.id);
      if (item) item.is_active = false;
      adminStore.set("coupons", coupons);
      adminStore.addAudit(actorEmail, "coupon.deactivate", "coupons", { id: payload.id });
      return reply.send({ ok: true, data: { id: payload.id, is_active: false } });
    }

    case "coupons_bulkGenerate": {
      const prefix = String(payload.prefix || "PROMO").toUpperCase();
      const count = Math.min(Number(payload.count || 10), 100);
      const coupons = [...(adminStore.get("coupons") || [])];
      const generated = [];
      for (let i = 0; i < count; i++) {
        const code = `${prefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const item = {
          id: `cpn_${crypto.randomUUID().slice(0, 6)}`,
          code,
          description: `Batch generated ${prefix}`,
          discount_type: payload.template?.discount_type || "percent",
          discount_value: Number(payload.template?.discount_value || 20),
          max_redemptions: 1,
          redemptions_count: 0,
          expires_at: "2027-12-31T23:59:59Z",
          is_active: true,
        };
        coupons.push(item);
        generated.push(item);
      }
      adminStore.set("coupons", coupons);
      adminStore.addAudit(actorEmail, "coupons.bulk_generate", "coupons", { prefix, count });
      return reply.send({ ok: true, data: { count: generated.length, items: generated } });
    }

    case "coupon_redemptions": {
      return reply.send({
        ok: true,
        data: {
          items: [
            { id: "red_01", coupon_code: "LAUNCH50", subscriber_email: "himanshikalra2004@gmail.com", redeemed_at: new Date().toISOString(), discount_amount: 99 },
          ],
          total: 1,
        },
      });
    }

    case "campaigns_list": {
      const items = adminStore.get("campaigns") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "campaign_upsert": {
      const campaigns = [...(adminStore.get("campaigns") || [])];
      let item = payload.id ? campaigns.find((c) => c.id === payload.id || c.slug === payload.slug) : null;
      if (item) {
        Object.assign(item, payload);
      } else {
        item = {
          id: `cmp_${crypto.randomUUID().slice(0, 6)}`,
          name: payload.name || "New Campaign",
          slug: payload.slug || `promo-${Date.now()}`,
          description: payload.description || "",
          status: payload.status || "active",
          badge_text: payload.badge_text || "OFFER",
          start_date: payload.start_date || new Date().toISOString(),
          end_date: payload.end_date || "2027-12-31T23:59:59Z",
          coupon_code: payload.coupon_code || "LAUNCH50",
          hero_headline: payload.hero_headline || "Streaming Special",
          hero_subhead: payload.hero_subhead || "",
          cta_text: payload.cta_text || "Claim Offer",
        };
        campaigns.push(item);
      }
      adminStore.set("campaigns", campaigns);
      adminStore.addAudit(actorEmail, "campaign.upsert", "campaigns", { slug: item.slug });
      return reply.send({ ok: true, data: item });
    }

    case "campaign_changeStatus": {
      const campaigns = [...(adminStore.get("campaigns") || [])];
      const item = campaigns.find((c) => c.id === payload.id);
      if (item) item.status = payload.status;
      adminStore.set("campaigns", campaigns);
      adminStore.addAudit(actorEmail, "campaign.change_status", "campaigns", { id: payload.id, status: payload.status });
      return reply.send({ ok: true, data: item });
    }

    case "campaign_getLanding": {
      const campaigns = adminStore.get("campaigns") || [];
      const item = campaigns.find((c) => c.slug === payload.slug || c.id === payload.id) || campaigns[0];
      return reply.send({ ok: true, data: item });
    }

    case "refund_request":
    case "refund_approve":
    case "refund_reject": {
      adminStore.addAudit(actorEmail, `refund.${functionName}`, "refunds", payload);
      return reply.send({
        ok: true,
        data: { id: payload.refund_id || `ref_${Date.now()}`, status: functionName === "refund_reject" ? "rejected" : "approved" },
      });
    }

    /* ==========================================
     * 5. ENGAGEMENT & SUPPORT
     * ========================================== */
    case "help_home": {
      const articles = publicHelpArticles();
      const categories = publicHelpCategories().map((category) => ({
        ...category,
        article_count: articles.filter((article) => article.category_id === category.id).length,
      }));
      return reply.send({ ok: true, data: { categories, popular: articles.slice(0, 5) } });
    }

    case "help_search": {
      const query = String(payload.query || payload.q || "").trim().toLowerCase();
      const category = payload.category ? publicHelpCategories().find((row) => row.slug === payload.category) : null;
      if (payload.category && !category) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Help topic not found." } });
      }
      const items = publicHelpArticles().filter(
        (article) =>
          (!category || article.category_id === category.id) &&
          [article.title, article.summary, article.body].some((text) => String(text || "").toLowerCase().includes(query)),
      );
      return reply.send({
        ok: true,
        data: { items: items.slice(0, Math.min(Number(payload.limit) || 20, 50)), total: items.length },
      });
    }

    case "help_article": {
      const article = publicHelpArticles().find((a) => a.slug === payload.slug || a.id === payload.slug);
      if (!article) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Article not found." } });
      }
      const category = publicHelpCategories().find((row) => row.id === article.category_id) || null;
      const related = publicHelpArticles()
        .filter((row) => row.id !== article.id && row.category_id === article.category_id)
        .slice(0, 4);
      return reply.send({ ok: true, data: { ...article, article, category, related } });
    }

    case "notificationTemplates": {
      const action = payload.action || "list";
      const templates = [...(adminStore.get("notification_templates") || [])];
      if (action === "list") {
        return reply.send({ ok: true, data: { items: templates, total: templates.length } });
      }
      if (action === "upsert") {
        let tpl = payload.id ? templates.find((t) => t.id === payload.id || t.code === payload.code) : null;
        if (tpl) {
          Object.assign(tpl, payload);
        } else {
          tpl = {
            id: `nt_${crypto.randomUUID().slice(0, 6)}`,
            code: payload.code || `tpl_${Date.now()}`,
            name: payload.name || "Custom Notification",
            channel: payload.channel || "email",
            subject: payload.subject || "",
            body: payload.body || "",
            variables: Array.isArray(payload.variables) ? payload.variables : [],
            is_active: payload.is_active !== false,
          };
          templates.push(tpl);
        }
        adminStore.set("notification_templates", templates);
        adminStore.addAudit(actorEmail, "notification_templates.upsert", "templates", tpl);
        return reply.send({ ok: true, data: tpl });
      }
      if (action === "sendTest") {
        const mailbox = adminStore.get("dev_mailbox") || [];
        mailbox.unshift({
          id: `msg_${Date.now()}`,
          channel: "email",
          recipient: actorEmail,
          subject: "[TEST] " + (payload.subject || "Template Test"),
          body: payload.body || "This is a test notification message.",
          created_at: new Date().toISOString(),
        });
        adminStore.set("dev_mailbox", mailbox);
        return reply.send({ ok: true, data: { sent: true, recipient: actorEmail } });
      }
      return reply.send({ ok: true, data: { items: templates } });
    }

    case "broadcasts": {
      const action = payload.action || "list";
      const broadcasts = [...(adminStore.get("broadcasts") || [])];
      if (action === "list") {
        return reply.send({ ok: true, data: { items: broadcasts, total: broadcasts.length } });
      }
      if (action === "preview") {
        const totalSubs = await prisma.user.count({ where: { user_type: "subscriber" } });
        return reply.send({ ok: true, data: { estimated_recipients: Math.max(totalSubs, 6) } });
      }
      if (action === "save" || action === "send") {
        const totalSubs = await prisma.user.count({ where: { user_type: "subscriber" } });
        const bc = {
          id: `bc_${crypto.randomUUID().slice(0, 6)}`,
          title: payload.title || "Streaming Notification",
          channel: payload.channel || "email",
          target_market: payload.target_market || "",
          target_tier: payload.target_tier || "all",
          status: action === "send" ? "sent" : "draft",
          subject: payload.subject || "",
          body: payload.body || "",
          sent_at: action === "send" ? new Date().toISOString() : null,
          recipients_count: totalSubs,
          successful_count: action === "send" ? totalSubs : 0,
          failed_count: 0,
        };
        broadcasts.unshift(bc);
        adminStore.set("broadcasts", broadcasts);
        adminStore.addAudit(actorEmail, `broadcasts.${action}`, "broadcasts", bc);
        return reply.send({ ok: true, data: bc });
      }
      if (action === "log") {
        return reply.send({
          ok: true,
          data: {
            items: [
              { id: "del_01", recipient: "himanshikalra2004@gmail.com", channel: "email", status: "delivered", delivered_at: new Date().toISOString() },
            ],
            total: 1,
          },
        });
      }
      return reply.send({ ok: true, data: { items: broadcasts } });
    }

    /* ==========================================
     * 6. SYSTEM, LEGAL, INTEGRATIONS & DEV TOOLS
     * ========================================== */
    case "featureFlags_list": {
      const items = adminStore.get("feature_flags") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "featureFlag_upsert": {
      const flags = [...(adminStore.get("feature_flags") || [])];
      let flag = flags.find((f) => f.key === payload.key);
      if (flag) {
        Object.assign(flag, payload, { updated_at: new Date().toISOString() });
      } else {
        flag = {
          key: payload.key,
          description: payload.description || "",
          is_enabled: Boolean(payload.is_enabled),
          markets: Array.isArray(payload.markets) ? payload.markets : [],
          updated_at: new Date().toISOString(),
        };
        flags.push(flag);
      }
      adminStore.set("feature_flags", flags);
      adminStore.addAudit(actorEmail, "feature_flags.upsert", "feature_flags", flag);
      return reply.send({ ok: true, data: flag });
    }

    case "featureFlags_getForMarket": {
      const market = (payload.market || "IN").toUpperCase();
      const flags = adminStore.get("feature_flags") || [];
      const enabledKeys = flags
        .filter((f) => f.is_enabled && (f.markets.length === 0 || f.markets.includes(market)))
        .map((f) => f.key);
      return reply.send({ ok: true, data: enabledKeys });
    }

    case "providerConfig_update": {
      adminStore.addAudit(actorEmail, "providers.update", "providers", payload);
      return reply.send({ ok: true, data: { provider_key: payload.provider_key, status: "connected", is_configured: true } });
    }

    case "legal_getDocument": {
      const docs = adminStore.get("legal_documents") || [];
      const market = String(payload.market || "").toUpperCase();
      const published = docs.filter((d) => d.doc_type === payload.doc_type && d.is_published);
      // Prefer the reader's market, then the document that applies everywhere.
      const doc =
        published.find((d) => market && d.market === market) ||
        published.find((d) => d.market === "GLOBAL") ||
        published[0];
      if (!doc) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Document not published" } });
      }
      return reply.send({ ok: true, data: doc });
    }

    case "devMailbox_list": {
      const items = adminStore.get("dev_mailbox") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "message_send": {
      const mailbox = [...(adminStore.get("dev_mailbox") || [])];
      const msg = {
        id: `msg_${Date.now()}`,
        channel: payload.channel || "email",
        recipient: payload.recipient,
        template_code: payload.template_code,
        subject: payload.subject || "Message from AmarAmi",
        body: payload.body || "",
        variables: payload.variables || {},
        created_at: new Date().toISOString(),
      };
      mailbox.unshift(msg);
      adminStore.set("dev_mailbox", mailbox);
      return reply.send({ ok: true, data: msg });
    }

    case "integration_listEvents": {
      const items = adminStore.get("integration_events") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "integration_replayEvent":
    case "simulator_emitTestEvent": {
      const events = [...(adminStore.get("integration_events") || [])];
      const event = {
        id: `evt_${Date.now()}`,
        provider: "simulator",
        event_type: "test.ping",
        capability: "testing",
        external_id: `sim_${crypto.randomBytes(4).toString("hex")}`,
        processing_status: "processed",
        payload: { ping: "pong", timestamp: new Date().toISOString() },
        created_at: new Date().toISOString(),
      };
      events.unshift(event);
      adminStore.set("integration_events", events);
      adminStore.addAudit(actorEmail, "integration.replay_event", "integration_events", event);
      return reply.send({ ok: true, data: event });
    }

    case "i18n_admin": {
      const action = payload.action || "stats";
      if (action === "stats") {
        return reply.send({
          ok: true,
          data: {
            languages: [
              { language: "en", total: 450, translated: 450, reviewed: 450, draft: 0, missing: 0 },
              { language: "bn", total: 450, translated: 435, reviewed: 410, draft: 25, missing: 15 },
              { language: "hi", total: 450, translated: 420, reviewed: 395, draft: 25, missing: 30 },
            ],
          },
        });
      }
      if (action === "list") {
        return reply.send({
          ok: true,
          data: {
            items: [
              { key: "nav.home", value: "Home", status: "reviewed" },
              { key: "nav.movies", value: "Movies", status: "reviewed" },
              { key: "nav.series", value: "Series", status: "reviewed" },
              { key: "nav.live", value: "Live TV", status: "reviewed" },
              { key: "nav.shorts", value: "Shorts", status: "reviewed" },
              { key: "player.watch_now", value: "Watch Now", status: "reviewed" },
            ],
            total: 6,
            counts: { all: 450, missing: 15, draft: 25, reviewed: 410 },
          },
        });
      }
      if (action === "upsert") {
        return reply.send({ ok: true, data: { language: payload.language, key: payload.key, value: payload.value, status: "draft" } });
      }
      if (action === "review") {
        return reply.send({ ok: true, data: { reviewed: (payload.keys || []).length } });
      }
      return reply.send({ ok: true, data: { ok: true } });
    }

    case "i18n_bundle": {
      const lang = payload.language || "en";
      const bnEntries = {
        "app.name": "আমারআমি",
        "nav.home": "হোম",
        "nav.movies": "চলচ্চিত্র",
        "nav.series": "সিরিজ",
        "nav.live": "লাইভ টিভি",
        "nav.shorts": "শর্টস",
        "nav.new_popular": "নতুন ও জনপ্রিয়",
        "nav.my_list": "আমার তালিকা",
        "nav.search": "অনুসন্ধান",
        "common.play": "চালান",
        "common.more_info": "বিস্তারিত",
        "common.add_to_list": "তালিকায় যোগ করুন",
        "common.in_my_list": "তালিকায় সংরক্ষিত",
        "common.sign_in": "সাইন ইন",
        "common.sign_out": "সাইন আউট",
        "common.account": "অ্যাকাউন্ট",
        "common.help": "সহায়তা",
        "common.profile": "প্রোফাইল",
        "common.search": "অনুসন্ধান করুন...",
        "common.new": "নতুন",
        "common.all": "সব",
        "common.back": "ফিরে যান",
        "landing.get_started": "শুরু করুন",
        "discovery.home_empty": "কোনো সামগ্রী পাওয়া যায়নি",
        "discovery.continue_watching": "দেখা চালিয়ে যান",
        "discovery.trending_movies": "জনপ্রিয় সিনেমা",
        "discovery.amaarami_exclusives": "আমারআমি এক্সক্লুসিভ",
        "discovery.bengali_masterpieces": "বাংলা মাস্টারপিস",
        "discovery.drama_romance": "নাটক ও রোম্যান্স",
        "player.skip_intro": "ইন্ট্রো এড়িয়ে যান",
        "player.next_episode": "পরবর্তী পর্ব",
        "player.resume": "চালিয়ে যান",
      };

      const enEntries = {
        "app.name": "AmaarAmi",
        "nav.home": "Home",
        "nav.movies": "Movies",
        "nav.series": "Series",
        "nav.live": "Live TV",
        "nav.shorts": "Shorts",
        "nav.new_popular": "New & Popular",
        "nav.my_list": "My List",
        "nav.search": "Search",
        "common.play": "Play",
        "common.more_info": "More Info",
        "common.add_to_list": "Add to My List",
        "common.in_my_list": "In My List",
        "common.sign_in": "Sign in",
        "common.sign_out": "Sign out",
        "common.account": "Account",
        "common.help": "Help",
        "common.profile": "Profile",
        "common.search": "Search...",
        "common.new": "NEW",
        "common.all": "All",
        "landing.get_started": "Get Started",
        "discovery.continue_watching": "Continue Watching",
      };

      return reply.send({
        ok: true,
        data: {
          language: lang,
          version: "1.2",
          entries: lang === "bn" ? bnEntries : enEntries,
        },
      });
    }

    case "i18n_generateDrafts": {
      return reply.send({ ok: true, data: { translated: 15, failed: 0, generated: 15 } });
    }

    case "account_updateMe": {
      const phone = payload.phone === undefined ? undefined : String(payload.phone || "").trim().slice(0, 30) || null;
      await prisma.user.update({
        where: { id: request.user.id },
        data: { preferred_language: payload.preferred_language || undefined, phone },
      });
      if (payload.full_name !== undefined) {
        saveMeta("user_meta", request.user.id, { full_name: String(payload.full_name || "").trim().slice(0, 120) });
      }
      return reply.send({ ok: true, data: { ok: true } });
    }

    case "devViewAs_set": {
      return reply.send({ ok: true, data: { view_as: payload.view_as || "super_admin" } });
    }

    case "paymentMethod_update": {
      return reply.send({
        ok: true,
        data: {
          brand: "Visa",
          last4: "4242",
          exp_month: 12,
          exp_year: 2028,
          is_default: true,
        },
      });
    }

    case "profile_create": {
      const owner = await prisma.user.findUnique({ where: { id: request.user.id }, include: { account: true } });
      const account = owner?.account;
      if (!account) {
        return reply.status(400).send({ ok: false, error: { message: "Account not found" } });
      }
      const newProf = await prisma.profile.create({
        data: {
          account_id: account.id,
          name: payload.name || "New Profile",
          avatar_url: payload.avatar_url || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=160&h=160&fit=crop&crop=face",
          is_kids: Boolean(payload.is_kids),
          maturity_rating_id: payload.maturity_rating_id || null,
          ui_language: payload.ui_language || "en",
        },
      });
      return reply.send({ ok: true, data: newProf });
    }

    case "profile_update": {
      const updated = await prisma.profile.update({
        where: { id: payload.id || payload.profile_id },
        data: {
          name: payload.name || undefined,
          avatar_url: payload.avatar_url || undefined,
          is_kids: payload.is_kids !== undefined ? Boolean(payload.is_kids) : undefined,
          maturity_rating_id: payload.maturity_rating_id || undefined,
          ui_language: payload.ui_language || undefined,
        },
      }).catch(() => null);
      return reply.send({ ok: true, data: updated || { id: payload.id } });
    }

    case "profile_delete": {
      await prisma.profile.delete({ where: { id: payload.id || payload.profile_id } }).catch(() => null);
      return reply.send({ ok: true, data: { id: payload.id || payload.profile_id, deleted: true } });
    }

    case "profile_setPin": {
      if (!/^\d{4}$/.test(String(payload.pin ?? ""))) {
        return reply.status(400).send({ ok: false, error: { code: "validation", message: "Enter a 4-digit PIN." } });
      }
      await prisma.profile.update({
        where: { id: payload.id || payload.profile_id },
        data: { pin_hash: await bcrypt.hash(String(payload.pin), 10) },
      });
      return reply.send({ ok: true, data: { id: payload.id, pin_set: true } });
    }

    case "profile_removePin": {
      await prisma.profile.update({
        where: { id: payload.id || payload.profile_id },
        data: { pin_hash: null },
      }).catch(() => null);
      return reply.send({ ok: true, data: { id: payload.id, pin_set: false } });
    }

    case "profile_verifyPin": {
      const profileId = payload.id || payload.profile_id;
      const now = Date.now();
      const attempts = pinAttempts.get(profileId);
      if (attempts?.lockedUntil > now) {
        return reply.status(429).send({
          ok: false,
          error: {
            code: "pin_locked",
            message: "Too many wrong PINs. Try again later.",
            details: { locked_until: new Date(attempts.lockedUntil).toISOString() },
          },
        });
      }
      const profile = await prisma.profile.findUnique({ where: { id: profileId }, select: { pin_hash: true } });
      const stored = profile?.pin_hash;
      const pin = String(payload.pin ?? "");
      // PINs saved before hashing was added are still plain digits.
      const valid = !stored || (stored.startsWith("$2") ? await bcrypt.compare(pin, stored) : stored === pin);
      if (!valid) {
        const count = (attempts?.lockedUntil ? 0 : attempts?.count || 0) + 1;
        pinAttempts.set(profileId, { count, lockedUntil: count >= 5 ? now + 15 * 60_000 : 0 });
        return reply.status(400).send({ ok: false, error: { code: "validation", message: "That PIN is not correct." } });
      }
      pinAttempts.delete(profileId);
      return reply.send({ ok: true, data: { valid: true } });
    }

    case "subscription_changePlan": {
      const { subscription_id, new_plan_id } = payload;
      await prisma.subscription.update({
        where: { id: subscription_id },
        data: { plan_id: new_plan_id },
      }).catch(() => null);
      adminStore.addAudit(actorEmail, "subscription.change_plan", "subscriptions", payload);
      return reply.send({ ok: true, data: { subscription_id, new_plan_id, status: "active" } });
    }

    case "subscription_devAction": {
      const { subscription_id, action } = payload;
      if (action === "force_expire") {
        await prisma.subscription.update({
          where: { id: subscription_id },
          data: { status: "canceled", current_period_end: new Date() },
        }).catch(() => null);
      } else if (action === "simulate_past_due") {
        await prisma.subscription.update({
          where: { id: subscription_id },
          data: { status: "past_due" },
        }).catch(() => null);
      } else if (action === "reset_trial") {
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + 30);
        await prisma.subscription.update({
          where: { id: subscription_id },
          data: { status: "trialing", current_period_end: nextMonth },
        }).catch(() => null);
      }
      adminStore.addAudit(actorEmail, `subscription.dev_action.${action}`, "subscriptions", payload);
      return reply.send({ ok: true, data: { subscription_id, action, ok: true } });
    }

    case "system_seedDefaults":
    case "billing_seedDefaults":
    case "authz_bootstrap": {
      adminStore.addAudit(actorEmail, `system.seed.${functionName}`, "system", { status: "success" });
      return reply.send({ ok: true, data: { bootstrapped: true, timestamp: new Date().toISOString() } });
    }

    default:
      return null;
  }
}
