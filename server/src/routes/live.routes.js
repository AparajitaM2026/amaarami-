import { prisma } from "../lib/prisma.js";
import { FREE_ACCESS } from "../lib/access.js";
import { findOwnProfile } from "../lib/functionAccess.js";
import { requireAuth } from "../lib/auth.js";

export async function liveRoutes(fastify, options) {
  // List live channels
  fastify.get("/api/v1/live/channels", async (request, reply) => {
    const channels = await prisma.liveChannel.findMany({
      where: { is_active: true },
      orderBy: { name: "asc" },
    });
    return reply.send({ ok: true, data: { items: channels } });
  });

  // Channel by slug
  fastify.get("/api/v1/live/:slug", async (request, reply) => {
    const { slug } = request.params;
    const channel = await prisma.liveChannel.findUnique({
      where: { slug },
    });

    if (!channel) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "Live channel not found." },
      });
    }

    return reply.send({ ok: true, data: channel });
  });
}

export async function watchlistRoutes(fastify, options) {
  // Get watchlist items for profile
  fastify.get("/api/v1/watchlist", { preHandler: requireAuth }, async (request, reply) => {
    const { profile_id } = request.query || {};
    if (!(await findOwnProfile(request.user, profile_id))) {
      return reply.send({ ok: true, data: { items: [] } });
    }

    const items = await prisma.watchlistItem.findMany({
      where: { profile_id },
      include: {
        title: {
          include: {
            localizations: true,
            genres: { include: { genre: true } },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    return reply.send({
      ok: true,
      data: { items: items.map((i) => i.title) },
    });
  });

  // Toggle watchlist
  fastify.post("/api/v1/watchlist/toggle", { preHandler: requireAuth }, async (request, reply) => {
    const { profile_id, title_id } = request.body || {};
    if (!profile_id || !title_id) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "profile_id and title_id are required." },
      });
    }

    if (!(await findOwnProfile(request.user, profile_id))) {
      return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Profile not found." } });
    }

    const existing = await prisma.watchlistItem.findUnique({
      where: {
        profile_id_title_id: { profile_id, title_id },
      },
    });

    if (existing) {
      await prisma.watchlistItem.delete({
        where: { id: existing.id },
      });
      return reply.send({ ok: true, data: { in_watchlist: false } });
    } else {
      await prisma.watchlistItem.create({
        data: { profile_id, title_id },
      });
      return reply.send({ ok: true, data: { in_watchlist: true } });
    }
  });
}

export async function systemRoutes(fastify, options) {
  // Plain-text ads.txt for Google AdSense verification
  fastify.get("/ads.txt", async (_request, reply) => {
    reply.type("text/plain; charset=utf-8");
    return reply.send("google.com, pub-6055906451824124, DIRECT, f08c47fec0942fa0\n");
  });

  // Plain-text robots.txt for search crawlers
  fastify.get("/robots.txt", async (_request, reply) => {
    reply.type("text/plain; charset=utf-8");
    return reply.send(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /profiles",
        "Disallow: /my-list",
        "Disallow: /account",
        "Disallow: /admin",
        "Sitemap: https://amaarami.com/sitemap.xml",
        "",
      ].join("\n"),
    );
  });

  // Dynamic XML sitemap listing home, categories, about/contact/help, legal docs, and all published titles
  fastify.get("/sitemap.xml", async (_request, reply) => {
    const base = "https://amaarami.com";
    const staticPaths = [
      "/",
      "/movies",
      "/series",
      "/shorts",
      "/new",
      "/live",
      "/about",
      "/contact",
      "/help",
      "/legal/terms",
      "/legal/privacy",
      ...(FREE_ACCESS ? [] : ["/legal/billing", "/legal/refund"]),
      "/legal/cookies",
      "/legal/advertising",
      "/legal/content",
      "/legal/copyright",
      "/legal/grievance",
    ];
    let titles = [];
    try {
      titles = await prisma.title.findMany({
        where: { status: "published" },
        select: { slug: true, updated_at: true },
        orderBy: { updated_at: "desc" },
      });
    } catch {
      titles = [];
    }
    const esc = (s) =>
      String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const urls = [
      ...staticPaths.map((p) => `  <url><loc>${esc(base + p)}</loc></url>`),
      ...titles.map((t) => {
        const lastmod = t.updated_at ? `<lastmod>${new Date(t.updated_at).toISOString().slice(0, 10)}</lastmod>` : "";
        return `  <url><loc>${esc(`${base}/title/${t.slug}`)}</loc>${lastmod}</url>`;
      }),
    ];
    reply.type("application/xml; charset=utf-8");
    return reply.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    );
  });

  // Health
  fastify.get("/api/v1/system/health", async (request, reply) => {
    return reply.send({
      ok: true,
      status: "healthy",
      server_time: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      platform: "AmaarAmi Server",
      version: "1.0.0",
    });
  });

  // Public settings
  fastify.get("/api/v1/settings/public", async (request, reply) => {
    const settings = await prisma.systemSetting.findMany({
      where: { is_public: true },
    });

    const map = {};
    for (const s of settings) {
      let val = s.value;
      if (s.value_type === "number") val = Number(val);
      if (s.value_type === "boolean") val = val === "true";
      if (s.value_type === "json") {
        try {
          val = JSON.parse(val);
        } catch (_) {
        // Best effort: carry on without it.
      }
      }
      map[s.key] = val;
    }

    return reply.send({ ok: true, data: map });
  });
}
