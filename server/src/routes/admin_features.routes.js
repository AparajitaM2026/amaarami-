import crypto from "crypto";
import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";

export async function handleAdminFeatureInvoke(functionName, payload, request, reply) {
  const actorEmail = request?.user?.email || "admin@binodanplus.com";

  switch (functionName) {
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
      return reply.send({
        ok: true,
        data: {
          items: [
            { id: "all", name: "All Ages", code: "U", min_age: 0, description: "Suitable for all audiences" },
            { id: "7_plus", name: "7+", code: "U/A 7+", min_age: 7, description: "Mild fantasy or comedic violence" },
            { id: "13_plus", name: "13+", code: "U/A 13+", min_age: 13, description: "Mature themes and action" },
            { id: "16_plus", name: "16+", code: "U/A 16+", min_age: 16, description: "Strong language and intense drama" },
            { id: "18_plus", name: "18+", code: "A", min_age: 18, description: "Restricted strictly to adult viewers" },
          ],
        },
      });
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
    case "subscriber_action": {
      const { account_id, action, reason } = payload;
      if (action === "suspend") {
        await prisma.account.update({ where: { id: account_id }, data: { status: "suspended" } }).catch(() => null);
      } else if (action === "unsuspend" || action === "resume") {
        await prisma.account.update({ where: { id: account_id }, data: { status: "active" } }).catch(() => null);
      }
      adminStore.addAudit(actorEmail, `subscriber.${action}`, "subscribers", { account_id, reason });
      return reply.send({
        ok: true,
        data: { account_id, action, status: action === "suspend" ? "suspended" : "active", message: `Action ${action} completed successfully.` },
      });
    }

    case "accountNote_add": {
      const { account_id, body } = payload;
      const notes = { ...(adminStore.get("account_notes") || {}) };
      if (!notes[account_id]) notes[account_id] = [];
      const note = {
        id: `note_${crypto.randomUUID().slice(0, 6)}`,
        account_id,
        body,
        author: actorEmail,
        created_at: new Date().toISOString(),
      };
      notes[account_id].unshift(note);
      adminStore.set("account_notes", notes);
      adminStore.addAudit(actorEmail, "subscriber.add_note", "subscribers", { account_id, body });
      return reply.send({ ok: true, data: note });
    }

    case "admin_accountLookup": {
      const email = String(payload.email || "").trim().toLowerCase();
      const user = await prisma.user.findFirst({
        where: { email },
        include: {
          account: {
            include: {
              profiles: true,
              subscriptions: { include: { plan_price: { include: { plan: true } } } },
            },
          },
        },
      });

      if (!user) {
        return reply.status(404).send({ ok: false, error: { code: "not_found", message: `No subscriber account found for ${email}` } });
      }

      const activeStreams = (adminStore.get("active_streams") || []).filter(
        (s) => s.account_id === user.account_id || s.account_id === "default"
      );

      return reply.send({
        ok: true,
        data: {
          user: { id: user.id, email: user.email, status: user.status, created_at: user.created_at },
          account: user.account,
          profiles: user.account?.profiles || [],
          devices: [
            { id: "dev_01", device_name: "Web Browser (Chrome)", device_type: "browser", status: "active", last_seen_at: new Date().toISOString() },
            { id: "dev_02", device_name: "Android Phone", device_type: "mobile", status: "active", last_seen_at: new Date().toISOString() },
          ],
          subscriptions: user.account?.subscriptions || [],
          active_streams: activeStreams,
        },
      });
    }

    case "admin_streams_list": {
      const items = adminStore.get("active_streams") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "admin_stream_end": {
      const { session_id } = payload;
      let streams = adminStore.get("active_streams") || [];
      streams = streams.filter((s) => s.id !== session_id);
      adminStore.set("active_streams", streams);
      adminStore.addAudit(actorEmail, "stream.end", "profiles_devices", { session_id });
      return reply.send({ ok: true, data: { session_id, ended: true } });
    }

    case "admin_avatars_list":
    case "avatars_list": {
      const kidsOnly = Boolean(payload.kids_only);
      let items = adminStore.get("avatars") || [];
      if (kidsOnly) items = items.filter((a) => a.is_kids);
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "admin_avatar_upsert": {
      const avatars = [...(adminStore.get("avatars") || [])];
      let item = payload.id ? avatars.find((a) => a.id === payload.id) : null;
      if (item) {
        Object.assign(item, payload);
      } else {
        item = {
          id: `av_${crypto.randomUUID().slice(0, 6)}`,
          name: payload.name || "Custom Avatar",
          url: payload.url,
          category: payload.category || "custom",
          is_kids: Boolean(payload.is_kids),
          is_active: payload.is_active !== false,
        };
        avatars.push(item);
      }
      adminStore.set("avatars", avatars);
      adminStore.addAudit(actorEmail, "avatar.upsert", "profiles_devices", item);
      return reply.send({ ok: true, data: item });
    }

    case "admin_device_revoke":
    case "device_revoke": {
      const { id } = payload;
      adminStore.addAudit(actorEmail, "device.revoke", "profiles_devices", { id });
      return reply.send({ ok: true, data: { id, status: "revoked" } });
    }

    case "devices_signOutAll": {
      adminStore.addAudit(actorEmail, "devices.sign_out_all", "profiles_devices", payload);
      return reply.send({ ok: true, data: { revoked: 2 } });
    }

    case "devices_listMine": {
      return reply.send({
        ok: true,
        data: {
          items: [
            { id: "dev_current", device_name: "Current Web Session", device_type: "browser", status: "active", is_current: true, last_seen_at: new Date().toISOString() },
          ],
          total: 1,
        },
      });
    }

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

    case "subscription_adminCancel": {
      const { subscription_id, immediately, reason } = payload;
      await prisma.subscription.update({
        where: { id: subscription_id },
        data: { status: immediately ? "canceled" : "cancel_at_period_end" },
      }).catch(() => null);
      adminStore.addAudit(actorEmail, "subscription.admin_cancel", "subscriptions", { subscription_id, immediately, reason });
      return reply.send({ ok: true, data: { subscription_id, status: immediately ? "canceled" : "cancel_at_period_end" } });
    }

    case "subscription_adminExtend": {
      const { subscription_id, days } = payload;
      const sub = await prisma.subscription.findUnique({ where: { id: subscription_id } }).catch(() => null);
      let currentEnd = sub?.current_period_end ? new Date(sub.current_period_end) : new Date();
      currentEnd.setDate(currentEnd.getDate() + Number(days || 30));
      await prisma.subscription.update({
        where: { id: subscription_id },
        data: { current_period_end: currentEnd, status: "active" },
      }).catch(() => null);
      adminStore.addAudit(actorEmail, "subscription.admin_extend", "subscriptions", { subscription_id, days, new_end: currentEnd });
      return reply.send({ ok: true, data: { subscription_id, extended_days: days, current_period_end: currentEnd } });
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

    case "export_create": {
      const entity = payload.entity_name || "subscribers";
      let csvContent = "";
      let filename = `export_${entity}_${Date.now()}.csv`;

      if (entity === "subscribers") {
        const users = await prisma.user.findMany({ include: { account: true } });
        csvContent = "User ID,Email,Status,Role,Country,Created At\n" +
          users.map((u) => `"${u.id}","${u.email}","${u.status}","${u.role}","${u.country || "IN"}","${u.created_at.toISOString()}"`).join("\n");
      } else if (entity === "titles" || entity === "catalogue") {
        const titles = await prisma.title.findMany();
        csvContent = "Title ID,Slug,Original Title,Type,Status,Release Year,Runtime Min\n" +
          titles.map((t) => `"${t.id}","${t.slug}","${t.original_title}","${t.type}","${t.status}",${t.release_year || ""},${t.runtime_min || ""}`).join("\n");
      } else {
        csvContent = "Record ID,Type,Timestamp,Status\n" +
          `"demo_01","${entity}","${new Date().toISOString()}","completed"\n`;
      }

      adminStore.addAudit(actorEmail, "export.create", "exports", { entity, filename });
      return reply.send({ ok: true, data: { filename, csv: csvContent } });
    }

    /* ==========================================
     * 5. ENGAGEMENT & SUPPORT
     * ========================================== */
    case "support_cannedReplies": {
      const action = payload.action || "list";
      const items = [...(adminStore.get("canned_replies") || [])];
      if (action === "list") {
        return reply.send({ ok: true, data: { items, total: items.length } });
      }
      if (action === "upsert") {
        let replyItem = payload.id ? items.find((r) => r.id === payload.id) : null;
        if (replyItem) {
          Object.assign(replyItem, payload);
        } else {
          replyItem = {
            id: `cr_${crypto.randomUUID().slice(0, 6)}`,
            shortcut: payload.shortcut || "reply",
            title: payload.title || "Quick Response",
            body: payload.body || "",
            category: payload.category || "general",
            is_active: payload.is_active !== false,
          };
          items.push(replyItem);
        }
        adminStore.set("canned_replies", items);
        adminStore.addAudit(actorEmail, "canned_replies.upsert", "support", replyItem);
        return reply.send({ ok: true, data: replyItem });
      }
      if (action === "deactivate") {
        const replyItem = items.find((r) => r.id === payload.id);
        if (replyItem) replyItem.is_active = false;
        adminStore.set("canned_replies", items);
        return reply.send({ ok: true, data: { id: payload.id, is_active: false } });
      }
      return reply.send({ ok: true, data: { items } });
    }

    case "contentRequests_admin": {
      const action = payload.action || "list";
      const requests = [...(adminStore.get("content_requests") || [])];
      if (action === "list") {
        const formatted = requests.map((r) => ({
          ...r,
          requested_title: r.requested_title || r.title,
          content_type: r.content_type || r.requested_type || "movie",
          vote_count: r.vote_count ?? r.votes_count ?? 1,
        }));
        return reply.send({ ok: true, data: { items: formatted, total: formatted.length } });
      }
      if (action === "update") {
        const item = requests.find((r) => r.id === payload.request_id || r.id === payload.id);
        if (item) {
          if (payload.status) item.status = payload.status;
          if (payload.linked_title_id) item.linked_title_id = payload.linked_title_id;
        }
        adminStore.set("content_requests", requests);
        adminStore.addAudit(actorEmail, "content_requests.update", "content_requests", payload);
        return reply.send({ ok: true, data: item });
      }
      return reply.send({ ok: true, data: { items: requests } });
    }

    case "content_requests": {
      const action = payload.action || "mine";
      const requests = adminStore.get("content_requests") || [];
      if (action === "create") {
        const newReq = {
          id: `cr_${crypto.randomUUID().slice(0, 6)}`,
          title: payload.title || "Requested Title",
          requested_type: payload.requested_type || "movie",
          year: Number(payload.year || 2024),
          notes: payload.notes || "",
          votes_count: 1,
          status: "pending",
          created_at: new Date().toISOString(),
        };
        requests.unshift(newReq);
        adminStore.set("content_requests", requests);
        return reply.send({ ok: true, data: newReq });
      }
      return reply.send({ ok: true, data: { items: requests } });
    }

    case "help_admin": {
      const action = payload.action || "list";
      const categories = [...(adminStore.get("help_categories") || [])];
      const articles = [...(adminStore.get("help_articles") || [])];

      if (action === "list") {
        return reply.send({ ok: true, data: { categories, articles, total: articles.length } });
      }
      if (action === "upsert") {
        let art = payload.id ? articles.find((a) => a.id === payload.id) : null;
        if (art) {
          Object.assign(art, payload, { updated_at: new Date().toISOString() });
        } else {
          art = {
            id: `ha_${crypto.randomUUID().slice(0, 6)}`,
            category_id: payload.category_id || categories[0]?.id,
            slug: payload.slug || (payload.title || "article").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            title: payload.title || "Help Article",
            summary: payload.summary || "",
            body: payload.body || "",
            keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
            helpful_votes: 0,
            is_published: payload.is_published !== false,
            updated_at: new Date().toISOString(),
          };
          articles.push(art);
        }
        adminStore.set("help_articles", articles);
        adminStore.addAudit(actorEmail, "help_articles.upsert", "help_articles", art);
        return reply.send({ ok: true, data: art });
      }
      if (action === "status") {
        const art = articles.find((a) => a.id === payload.id);
        if (art) art.is_published = payload.status === "published";
        adminStore.set("help_articles", articles);
        return reply.send({ ok: true, data: art });
      }
      if (action === "category_upsert") {
        let cat = payload.id ? categories.find((c) => c.id === payload.id) : null;
        if (cat) {
          Object.assign(cat, payload);
        } else {
          cat = {
            id: `hc_${crypto.randomUUID().slice(0, 6)}`,
            slug: payload.slug || (payload.name || "cat").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            name: payload.name || "New Category",
            description: payload.description || "",
            sort_order: Number(payload.sort_order || 0),
            is_published: true,
          };
          categories.push(cat);
        }
        adminStore.set("help_categories", categories);
        return reply.send({ ok: true, data: cat });
      }
      return reply.send({ ok: true, data: { categories, articles } });
    }

    case "help_home": {
      const categories = (adminStore.get("help_categories") || []).filter((c) => c.is_published);
      const articles = (adminStore.get("help_articles") || []).filter((a) => a.is_published);
      return reply.send({ ok: true, data: { categories, popular_articles: articles.slice(0, 5) } });
    }

    case "help_search": {
      const query = String(payload.query || "").toLowerCase();
      const articles = (adminStore.get("help_articles") || []).filter(
        (a) => a.is_published && (a.title.toLowerCase().includes(query) || a.summary.toLowerCase().includes(query))
      );
      return reply.send({ ok: true, data: { items: articles, total: articles.length } });
    }

    case "help_article": {
      const article = (adminStore.get("help_articles") || []).find((a) => a.slug === payload.slug || a.id === payload.slug);
      return reply.send({ ok: true, data: article || null });
    }

    case "help_vote": {
      const articles = [...(adminStore.get("help_articles") || [])];
      const article = articles.find((a) => a.slug === payload.slug || a.id === payload.slug);
      if (article) article.helpful_votes = (article.helpful_votes || 0) + 1;
      adminStore.set("help_articles", articles);
      return reply.send({ ok: true, data: { ok: true, helpful_votes: article?.helpful_votes || 1 } });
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

    case "admin_legal_list": {
      const items = adminStore.get("legal_documents") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "admin_legal_upsert": {
      const docs = [...(adminStore.get("legal_documents") || [])];
      let doc = payload.id ? docs.find((d) => d.id === payload.id) : null;
      if (doc) {
        Object.assign(doc, payload);
      } else {
        doc = {
          id: `leg_${crypto.randomUUID().slice(0, 6)}`,
          doc_type: payload.doc_type || "terms_of_service",
          market: payload.market || "IN",
          language_code: payload.language_code || "en",
          version: payload.version || "1.0",
          title: payload.title || "Legal Document",
          body: payload.body || "",
          published_at: null,
          is_published: false,
        };
        docs.push(doc);
      }
      adminStore.set("legal_documents", docs);
      adminStore.addAudit(actorEmail, "legal.upsert", "settings", doc);
      return reply.send({ ok: true, data: doc });
    }

    case "admin_legal_publish": {
      const docs = [...(adminStore.get("legal_documents") || [])];
      const doc = docs.find((d) => d.id === payload.id);
      if (doc) {
        doc.is_published = true;
        doc.published_at = new Date().toISOString();
      }
      adminStore.set("legal_documents", docs);
      adminStore.addAudit(actorEmail, "legal.publish", "settings", { id: payload.id });
      return reply.send({ ok: true, data: doc });
    }

    case "legal_getDocument": {
      const docs = adminStore.get("legal_documents") || [];
      const doc = docs.find((d) => d.doc_type === payload.doc_type && d.is_published) || docs[0];
      return reply.send({ ok: true, data: doc || null });
    }

    case "admin_dataRequests_list":
    case "dataRequests_listMine": {
      const items = adminStore.get("data_requests") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
    }

    case "admin_dataRequest_update": {
      const requests = [...(adminStore.get("data_requests") || [])];
      const item = requests.find((r) => r.id === payload.id);
      if (item) {
        if (payload.status) item.status = payload.status;
        if (payload.note) item.note = payload.note;
        item.handled_by = payload.handled_by || actorEmail;
        if (payload.status === "completed") item.completed_at = new Date().toISOString();
      }
      adminStore.set("data_requests", requests);
      adminStore.addAudit(actorEmail, "data_requests.update", "data_requests", item);
      return reply.send({ ok: true, data: item });
    }

    case "dataRequest_create": {
      const requests = [...(adminStore.get("data_requests") || [])];
      const item = {
        id: `dr_${crypto.randomUUID().slice(0, 6)}`,
        account_id: payload.account_id || "acc_user",
        user_email: actorEmail,
        request_type: payload.request_type || "access",
        details: payload.details || "",
        status: "pending",
        handled_by: null,
        created_at: new Date().toISOString(),
      };
      requests.unshift(item);
      adminStore.set("data_requests", requests);
      return reply.send({ ok: true, data: item });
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

    case "audit_list": {
      const items = adminStore.get("audit_log") || [];
      return reply.send({ ok: true, data: { items, total: items.length } });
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
      const userId = request?.user?.id;
      if (userId) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            preferred_language: payload.preferred_language || undefined,
            phone: payload.phone || undefined,
            country: payload.country || undefined,
          },
        }).catch(() => null);
      }
      return reply.send({ ok: true, data: { ok: true } });
    }

    case "consent_listMine": {
      return reply.send({
        ok: true,
        data: {
          marketing_emails: true,
          product_updates: true,
          analytics_cookies: true,
          updated_at: new Date().toISOString(),
        },
      });
    }

    case "consent_update": {
      return reply.send({ ok: true, data: { ok: true, updated_at: new Date().toISOString() } });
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
      const accountId = request?.user?.account_id;
      const account = accountId ? await prisma.account.findUnique({ where: { id: accountId } }) : await prisma.account.findFirst();
      if (!account) {
        return reply.status(400).send({ ok: false, error: { message: "Account not found" } });
      }
      const newProf = await prisma.profile.create({
        data: {
          account_id: account.id,
          name: payload.name || "New Profile",
          avatar_url: payload.avatar_url || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=160&h=160&fit=crop&crop=face",
          is_kids: Boolean(payload.is_kids),
          maturity_rating_id: payload.maturity_rating_id || "all",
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
      await prisma.profile.update({
        where: { id: payload.id || payload.profile_id },
        data: { pin_hash: payload.pin || "0000" },
      }).catch(() => null);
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
