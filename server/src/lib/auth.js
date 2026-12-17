import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "./prisma.js";
import { adminStore } from "./adminStore.js";

// The old built-in key was published with the code, so it can never be trusted
// again: anyone holding it could sign an admin token. Without a private
// JWT_SECRET the server uses a temporary key instead.
const configuredSecret = process.env.JWT_SECRET || "";
const isPublishedSecret = configuredSecret.startsWith("binodanplus_super_secure");
const hasPrivateSecret = configuredSecret.length >= 32 && !isPublishedSecret;
const JWT_SECRET = hasPrivateSecret ? configuredSecret : crypto.randomBytes(48).toString("hex");
if (!hasPrivateSecret) {
  console.warn("[Auth] Set a new private JWT_SECRET (32+ characters) in server/.env. Until then everyone is signed out on each restart.");
}

export const SUPER_ADMIN_EMAILS = new Set([
  "aparajita@ottsol.com",
  "himanshi@ottsol.com",
  // More owners, comma separated, without touching the code.
  ...String(process.env.SUPER_ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
]);

export function isSuperAdminEmail(email) {
  return SUPER_ADMIN_EMAILS.has(String(email || "").trim().toLowerCase());
}

export async function isAuthorizedSuperAdmin(user) {
  if (!user || !user.email) return false;
  if (isSuperAdminEmail(user.email)) return true;
  if (!user.id) return false;
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true, user_type: true, status: true },
  });
  return Boolean(
    dbUser &&
      dbUser.status === "active" &&
      dbUser.role === "admin" &&
      dbUser.user_type === "staff",
  );
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      user_type: user.user_type,
      account_id: user.account_id,
    },
    JWT_SECRET,
    { expiresIn: "30d" }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

/** Ends every session a user has now; signing in again starts a new one. */
export function revokeSessions(userId) {
  adminStore.set("revoked_sessions", {
    ...(adminStore.data.revoked_sessions || {}),
    [userId]: Math.floor(Date.now() / 1000),
  });
}

const isRevoked = (decoded) => decoded.iat <= (adminStore.data.revoked_sessions?.[decoded.id] || 0);

export async function authMiddleware(request, reply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return; // anonymous request allowed on public routes
  }

  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);
  if (decoded && !isRevoked(decoded)) {
    request.user = decoded;
  }
}

export async function requireAuth(request, reply) {
  if (!request.user) {
    return reply.status(401).send({
      ok: false,
      error: { code: "unauthenticated", message: "Authentication required." },
    });
  }
}

export async function requireAdmin(request, reply) {
  const allowed = await isAuthorizedSuperAdmin(request.user);
  if (!allowed) {
    return reply.status(403).send({
      ok: false,
      error: { code: "forbidden", message: "Super admin access required." },
    });
  }
}
