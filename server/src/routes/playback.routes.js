import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";
import { findOwnProfile } from "../lib/functionAccess.js";
import { signStoredVideoUrl } from "../lib/r2.js";

export async function playbackRoutes(fastify, options) {
  // Start playback session
  fastify.post("/api/v1/playback/start", { preHandler: requireAuth }, async (request, reply) => {
    const { video_ref, profile_id } = request.body || {};

    if (!video_ref) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "video_ref is required." },
      });
    }

    // Lookup title or episode
    let title = await prisma.title.findFirst({
      where: {
        OR: [{ id: video_ref }, { slug: video_ref }],
      },
    });

    let episode = null;
    if (!title) {
      episode = await prisma.episode.findUnique({
        where: { id: video_ref },
        include: { season_ref: { include: { title_ref: true } } },
      });
      if (episode) {
        title = episode.season_ref.title_ref;
      }
    }

    if (!title && !episode) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "Media content not found." },
      });
    }

    // Default sample HLS stream if none assigned
    let streamUrl = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
    if (title?.video_asset_id) {
      const asset = await prisma.videoAsset.findUnique({
        where: { id: title.video_asset_id },
      });
      if (asset?.playback_url) {
        streamUrl = asset.playback_url;
      }
    }

    // Lookup saved progress
    let savedPosition = 0;
    streamUrl = await signStoredVideoUrl(streamUrl);
    if (profile_id && (await findOwnProfile(request.user, profile_id))) {
      const progress = await prisma.playbackProgress.findFirst({
        where: {
          profile_id,
          title_id: title.id,
          episode_id: episode ? episode.id : null,
        },
      });
      if (progress) {
        savedPosition = progress.position_sec;
      }
    }

    return reply.send({
      ok: true,
      data: {
        session_id: `session_${Date.now()}`,
        stream_url: streamUrl,
        format: "hls",
        start_position_sec: savedPosition,
        title: {
          id: title.id,
          name: title.original_title,
          slug: title.slug,
        },
        episode: episode
          ? {
              id: episode.id,
              episode_number: episode.episode_number,
              title: episode.title,
            }
          : null,
      },
    });
  });

  // Report playback progress (Continue Watching)
  fastify.post("/api/v1/playback/progress", { preHandler: requireAuth }, async (request, reply) => {
    const { profile_id, title_id, episode_id, position_sec = 0, duration_sec = 0, completed = false } =
      request.body || {};

    if (!profile_id || !title_id) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "profile_id and title_id are required." },
      });
    }

    if (!(await findOwnProfile(request.user, profile_id))) {
      return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Profile not found." } });
    }

    const progress = await prisma.playbackProgress.upsert({
      where: {
        profile_id_title_id_episode_id: {
          profile_id,
          title_id,
          episode_id: episode_id || null,
        },
      },
      update: {
        position_sec: Math.floor(position_sec),
        duration_sec: Math.floor(duration_sec),
        completed: Boolean(completed),
      },
      create: {
        profile_id,
        title_id,
        episode_id: episode_id || null,
        position_sec: Math.floor(position_sec),
        duration_sec: Math.floor(duration_sec),
        completed: Boolean(completed),
      },
    });

    return reply.send({ ok: true, data: progress });
  });

  // Get continue watching list
  fastify.get("/api/v1/playback/continue-watching", { preHandler: requireAuth }, async (request, reply) => {
    const { profile_id } = request.query || {};
    if (!(await findOwnProfile(request.user, profile_id))) {
      return reply.send({ ok: true, data: { items: [] } });
    }

    const items = await prisma.playbackProgress.findMany({
      where: {
        profile_id,
        completed: false,
        position_sec: { gt: 10 },
      },
      orderBy: { updated_at: "desc" },
      take: 10,
      include: {
        title: {
          include: {
            localizations: true,
            genres: { include: { genre: true } },
          },
        },
        episode: true,
      },
    });

    return reply.send({ ok: true, data: { items } });
  });
}
