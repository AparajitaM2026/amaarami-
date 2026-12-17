import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";
import { findOwnProfile } from "../lib/functionAccess.js";

const notFound = (reply) =>
  reply.status(404).send({ ok: false, error: { code: "not_found", message: "Profile not found." } });
const publicProfile = ({ pin_hash, ...profile }) => ({ ...profile, pin_set: Boolean(pin_hash) });

export async function profileRoutes(fastify, options) {
  // List profiles for the authenticated user's account
  fastify.get("/api/v1/profiles", { preHandler: requireAuth }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
    });

    if (!user || !user.account_id) {
      return reply.send({ ok: true, data: { items: [] } });
    }

    const profiles = await prisma.profile.findMany({
      where: { account_id: user.account_id, is_archived: false },
      orderBy: { is_primary: "desc" },
    });

    return reply.send({ ok: true, data: { items: profiles.map(publicProfile) } });
  });

  // Create new profile
  fastify.post("/api/v1/profiles", { preHandler: requireAuth }, async (request, reply) => {
    const { name, is_kids = false, avatar_id } = request.body || {};
    if (!name || !name.trim()) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "Profile name is required." },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
    });

    if (!user || !user.account_id) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "Account not found." },
      });
    }

    // Check plan profile limit
    const existingCount = await prisma.profile.count({
      where: { account_id: user.account_id, is_archived: false },
    });

    if (existingCount >= 5) {
      return reply.status(403).send({
        ok: false,
        error: { code: "profile_limit_reached", message: "Maximum profiles reached for your account." },
      });
    }

    const profile = await prisma.profile.create({
      data: {
        account_id: user.account_id,
        name: name.trim(),
        is_kids: Boolean(is_kids),
        avatar_id,
        is_primary: existingCount === 0,
      },
    });

    return reply.send({ ok: true, data: profile });
  });

  // Update profile
  fastify.put("/api/v1/profiles/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params;
    const { name, is_kids, avatar_id, ui_language } = request.body || {};
    if (!(await findOwnProfile(request.user, id))) return notFound(reply);

    const profile = await prisma.profile.update({
      where: { id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(typeof is_kids === "boolean" ? { is_kids } : {}),
        ...(avatar_id ? { avatar_id } : {}),
        ...(ui_language ? { ui_language } : {}),
      },
    });

    return reply.send({ ok: true, data: publicProfile(profile) });
  });

  // Delete / Archive profile
  fastify.delete("/api/v1/profiles/:id", { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params;
    if (!(await findOwnProfile(request.user, id))) return notFound(reply);

    await prisma.profile.update({
      where: { id },
      data: { is_archived: true },
    });

    return reply.send({ ok: true, data: { message: "Profile archived." } });
  });
}
