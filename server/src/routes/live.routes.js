import { prisma } from "../lib/prisma.js";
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
    if (!profile_id) {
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
  // Health
  fastify.get("/api/v1/system/health", async (request, reply) => {
    return reply.send({
      ok: true,
      status: "healthy",
      server_time: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      platform: "AmarAmi Independent SVOD Server",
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
        } catch (_) {}
      }
      map[s.key] = val;
    }

    return reply.send({ ok: true, data: map });
  });
}
