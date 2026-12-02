import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";

export async function shortsRoutes(fastify, options) {
  // Shorts feed
  fastify.get("/api/v1/shorts/feed", async (request, reply) => {
    const { limit = 10, cursor } = request.query || {};

    const shorts = await prisma.short.findMany({
      where: { status: "published" },
      take: Number(limit),
      orderBy: { created_at: "desc" },
    });

    return reply.send({
      ok: true,
      data: {
        items: shorts,
        has_more: false,
      },
    });
  });

  // Short detail
  fastify.get("/api/v1/shorts/:id", async (request, reply) => {
    const { id } = request.params;
    const short = await prisma.short.findUnique({
      where: { id },
    });

    if (!short) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "Short not found." },
      });
    }

    return reply.send({ ok: true, data: short });
  });

  // Like a short
  fastify.post("/api/v1/shorts/:id/like", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params;
    const short = await prisma.short.update({
      where: { id },
      data: { likes_count: { increment: 1 } },
    });

    return reply.send({ ok: true, data: { likes_count: short.likes_count } });
  });
}
