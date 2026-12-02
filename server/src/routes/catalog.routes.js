import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";

export async function catalogRoutes(fastify, options) {
  // Homepage discovery rows
  fastify.get("/api/v1/discovery/homepage", async (request, reply) => {
    const rows = await prisma.homepageRow.findMany({
      where: { is_active: true },
      orderBy: { sort_order: "asc" },
      include: {
        items: {
          orderBy: { sort_order: "asc" },
          include: {
            title: {
              include: {
                localizations: true,
                genres: { include: { genre: true } },
              },
            },
          },
        },
      },
    });

    const banners = await prisma.title.findMany({
      where: { status: "published" },
      take: 5,
      include: {
        localizations: true,
        genres: { include: { genre: true } },
      },
    });

    return reply.send({
      ok: true,
      data: {
        banners,
        rows: rows.map((r) => ({
          id: r.id,
          title: r.title,
          row_type: r.row_type,
          items: r.items.map((i) => i.title),
        })),
      },
    });
  });

  // Movies list
  fastify.get("/api/v1/titles/movies", async (request, reply) => {
    const { genre, limit = 20, page = 1 } = request.query || {};
    const skip = (Number(page) - 1) * Number(limit);

    const where = {
      type: "movie",
      status: "published",
    };

    if (genre) {
      where.genres = { some: { genre: { slug: genre } } };
    }

    const [items, total] = await Promise.all([
      prisma.title.findMany({
        where,
        take: Number(limit),
        skip,
        orderBy: { created_at: "desc" },
        include: {
          localizations: true,
          genres: { include: { genre: true } },
        },
      }),
      prisma.title.count({ where }),
    ]);

    return reply.send({
      ok: true,
      data: {
        items,
        total,
        page: Number(page),
        page_size: Number(limit),
      },
    });
  });

  // Series list
  fastify.get("/api/v1/titles/series", async (request, reply) => {
    const { genre, limit = 20, page = 1 } = request.query || {};
    const skip = (Number(page) - 1) * Number(limit);

    const where = {
      type: "series",
      status: "published",
    };

    if (genre) {
      where.genres = { some: { genre: { slug: genre } } };
    }

    const [items, total] = await Promise.all([
      prisma.title.findMany({
        where,
        take: Number(limit),
        skip,
        orderBy: { created_at: "desc" },
        include: {
          localizations: true,
          genres: { include: { genre: true } },
          seasons: {
            include: { episodes: true },
          },
        },
      }),
      prisma.title.count({ where }),
    ]);

    return reply.send({
      ok: true,
      data: {
        items,
        total,
        page: Number(page),
        page_size: Number(limit),
      },
    });
  });

  // Title by slug
  fastify.get("/api/v1/titles/:slug", async (request, reply) => {
    const { slug } = request.params;
    const title = await prisma.title.findUnique({
      where: { slug },
      include: {
        localizations: true,
        genres: { include: { genre: true } },
        seasons: {
          orderBy: { season_number: "asc" },
          include: {
            episodes: {
              orderBy: { episode_number: "asc" },
            },
          },
        },
      },
    });

    if (!title) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "Title not found." },
      });
    }

    return reply.send({
      ok: true,
      data: title,
    });
  });

  // Search
  fastify.get("/api/v1/discovery/search", async (request, reply) => {
    const { q = "" } = request.query || {};
    if (!q.trim()) {
      return reply.send({ ok: true, data: { items: [], total: 0 } });
    }

    const items = await prisma.title.findMany({
      where: {
        status: "published",
        OR: [
          { original_title: { contains: q, mode: "insensitive" } },
          { localizations: { some: { title: { contains: q, mode: "insensitive" } } } },
        ],
      },
      include: {
        localizations: true,
        genres: { include: { genre: true } },
      },
      take: 20,
    });

    return reply.send({
      ok: true,
      data: { items, total: items.length },
    });
  });

  // Genres
  fastify.get("/api/v1/genres", async (request, reply) => {
    const genres = await prisma.genre.findMany({
      orderBy: { name: "asc" },
    });
    return reply.send({ ok: true, data: { items: genres } });
  });
}
