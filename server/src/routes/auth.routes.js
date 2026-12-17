import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { metaOf } from "../lib/storeMeta.js";
import { FREE_ACCESS } from "../lib/access.js";
import { generateToken, requireAdmin, requireAuth } from "../lib/auth.js";
import {
  sendPasswordResetEmail,
  sendVerificationCodeEmail,
  sendWelcomeEmail,
} from "../lib/email.js";
import {
  checkOtp,
  consumeResetToken,
  issueOtp,
  issueResetToken,
  otpCooldown,
} from "../lib/authCodes.js";

/** A registered account that has not confirmed its email yet. */
const PENDING_STATUS = "pending_verification";
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Compared against when the email is unknown, so timing matches a real check.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const normalizeEmail = (email) => String(email ?? "").toLowerCase().trim();
const frontendBase = () => process.env.FRONTEND_URL || "http://localhost:5173";

const GOOGLE_REDIRECT_URI = () =>
  process.env.GOOGLE_REDIRECT_URI || "http://localhost:4000/api/v1/auth/google/callback";

/** Google OAuth client id/secret from the environment, else from system settings. */
async function getGoogleConfig() {
  let clientId = process.env.GOOGLE_CLIENT_ID;
  let clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId) {
    const row = await prisma.systemSetting.findUnique({ where: { key: "auth.google_client_id" } });
    clientId = row?.value || "";
  }
  if (!clientSecret) {
    const row = await prisma.systemSetting.findUnique({ where: { key: "auth.google_client_secret" } });
    clientSecret = row?.value || "";
  }
  return { clientId, clientSecret };
}

/** The user fields safe to send to the browser — never the password hash. */
function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    user_type: user.user_type,
    status: user.status,
    country: user.country,
    account_id: user.account_id,
    full_name: metaOf("user_meta", user.id).full_name || "",
    phone: user.phone || "",
    preferred_language: user.preferred_language,
  };
}

function fail(reply, status, code, message) {
  return reply.status(status).send({ ok: false, error: { code, message }, message });
}

export async function authRoutes(fastify, options) {
  // Shared login handler
  async function handleLogin(request, reply) {
    const { email, password } = request.body || {};
    if (!email || !password) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "Email and password are required." },
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });

    // The same answer for "no such user" and "wrong password", and a bcrypt
    // compare either way, so the response does not reveal which emails exist.
    const isValid = await bcrypt.compare(String(password), user?.password_hash ?? DUMMY_HASH);
    if (!user || !isValid) {
      return reply.status(401).send({
        ok: false,
        error: { code: "unauthenticated", message: "Invalid email or password." },
      });
    }

    if (user.status === PENDING_STATUS) {
      return reply.status(403).send({
        ok: false,
        error: {
          code: "email_not_verified",
          message: "Please verify your email first. Sign up again with the same email to get a new code.",
        },
      });
    }

    if (user.status !== "active") {
      return reply.status(403).send({
        ok: false,
        error: { code: "account_suspended", message: "Your account is suspended." },
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });

    const token = generateToken(user);

    const profiles = user.account_id
      ? await prisma.profile.findMany({
          where: { account_id: user.account_id, is_archived: false },
        })
      : [];

    const userData = {
      id: user.id,
      email: user.email,
      role: user.role,
      user_type: user.user_type,
      status: user.status,
      country: user.country,
      account_id: user.account_id,
    };

    return reply.send({
      ok: true,
      access_token: token,
      data: {
        token,
        user: userData,
        profiles,
      },
      user: userData,
    });
  }

  // Shared me handler
  async function handleMe(request, reply) {
    if (!request.user) {
      return reply.status(401).send({
        ok: false,
        error: { code: "unauthenticated", message: "Not authenticated" },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
    });

    if (!user) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "User not found." },
      });
    }

    const profiles = user.account_id
      ? await prisma.profile.findMany({
          where: { account_id: user.account_id, is_archived: false },
        })
      : [];

    const activeSubscription = user.account_id
      ? await prisma.subscription.findFirst({
          where: { account_id: user.account_id, status: "active" },
          include: { plan_price: { include: { plan: true } } },
        })
      : null;

    const resData = {
      ...publicUser(user),
      profiles,
      subscription: activeSubscription,
    };

    return reply.send(resData);
  }

  // REST routes
  fastify.post("/api/v1/auth/login", handleLogin);
  fastify.get("/api/v1/auth/me", { preHandler: requireAuth }, handleMe);

  // Base44 SDK compatible routes
  fastify.post("/api/apps/:appId/auth/login", handleLogin);
  fastify.post("/apps/:appId/auth/login", handleLogin);
  fastify.get("/api/apps/:appId/entities/User/me", handleMe);
  fastify.get("/apps/:appId/entities/User/me", handleMe);
  fastify.get("/api/apps/:appId/auth/me", handleMe);

  // Public login info
  fastify.get("/api/apps/public/login-info/by-id/:appId", async (request, reply) => {
    return reply.send({
      auth_config: {
        mfa_policy: "optional",
        allow_password_login: true,
        allow_google_login: true,
      },
    });
  });

  // Helper to upsert a user from Google authentication
  async function findOrCreateGoogleUser({ email, name, picture }) {
    const normalizedEmail = normalizeEmail(email);
    if (!EMAIL_RE.test(normalizedEmail)) throw new Error("A valid Google email is required.");
    let user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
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
      const account = await prisma.account.create({
        data: {
          owner_user_id: "temp",
          country: "IN",
          market_code: "IN",
          currency: "INR",
          status: "active",
        },
      });

      const randomPassword = await bcrypt.hash(crypto.randomUUID(), 10);
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          password_hash: randomPassword,
          role: "user",
          user_type: "subscriber",
          status: "active",
          account_id: account.id,
        },
      });

      await prisma.account.update({
        where: { id: account.id },
        data: { owner_user_id: user.id },
      });

      await prisma.profile.create({
        data: {
          account_id: account.id,
          name: name || normalizedEmail.split("@")[0],
          avatar_url: picture || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200",
          is_kids: false,
          is_primary: true,
          maturity_rating_id: null,
        },
      });

      // Grant complimentary trial subscription so user can browse immediately
      const defaultPrice = FREE_ACCESS
        ? null
        : await prisma.planPrice.findFirst({
            where: { is_active: true },
            orderBy: { price_amount: "desc" },
          });
      if (defaultPrice) {
        const now = new Date();
        const periodEnd = new Date(now);
        periodEnd.setDate(periodEnd.getDate() + 30);
        await prisma.subscription.create({
          data: {
            account_id: account.id,
            plan_price_id: defaultPrice.id,
            status: "active",
            current_period_start: now,
            current_period_end: periodEnd,
          },
        });
      }

      user = await prisma.user.findUnique({
        where: { id: user.id },
        include: {
          account: {
            include: {
              profiles: true,
              subscriptions: { include: { plan_price: { include: { plan: true } } } },
            },
          },
        },
      });
    }

    if (user.status === PENDING_STATUS) {
      // Google has verified this address, which completes the pending sign-up.
      await prisma.user.update({ where: { id: user.id }, data: { status: "active" } });
      user.status = "active";
    }
    if (user.status !== "active") {
      const err = new Error("Your account is suspended.");
      err.code = "account_suspended";
      throw err;
    }

    prisma.user.update({ where: { id: user.id }, data: { last_login_at: new Date() } }).catch(() => {});

    const token = generateToken(user);
    const profiles = user.account?.profiles || [];
    return { user, token, profiles };
  }

  // Google OAuth Initiation
  fastify.get("/api/v1/auth/google", async (request, reply) => {
    const { returnTo = "/" } = request.query || {};

    const { clientId, clientSecret } = await getGoogleConfig();

    // If real Google Client ID is configured, redirect to Google OAuth
    if (clientId && clientSecret) {
      const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      googleAuthUrl.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: GOOGLE_REDIRECT_URI(),
        response_type: "code",
        scope: "openid email profile",
        access_type: "offline",
        prompt: "select_account",
        state: returnTo,
      }).toString();

      return reply.redirect(googleAuthUrl.toString());
    }

    // Google is not configured: never fake a Google sign-in, send the user back.
    return reply.redirect(
      `${frontendBase()}/login?error=${encodeURIComponent("Google sign-in is not available right now.")}`,
    );
  });

  // Google OAuth Callback Handler
  fastify.get("/api/v1/auth/google/callback", async (request, reply) => {
    const { code, state: returnTo = "/" } = request.query || {};
    const loginError = (message) =>
      reply.redirect(`${frontendBase()}/login?error=${encodeURIComponent(message)}`);

    if (!code) return loginError("Google sign-in was cancelled.");

    try {
      const { clientId, clientSecret } = await getGoogleConfig();
      if (!clientId || !clientSecret) return loginError("Google sign-in is not available right now.");

      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: GOOGLE_REDIRECT_URI(),
          grant_type: "authorization_code",
        }),
      });
      const tokenData = await tokenResponse.json();

      if (!tokenData.access_token) {
        console.error("Google token exchange failed:", tokenData.error || tokenResponse.status);
        return loginError("Google sign-in failed. Please try again.");
      }

      const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const googleUser = await userInfoResponse.json();

      // Only trust an address Google itself has verified.
      if (!googleUser?.email || googleUser.email_verified !== true) {
        return loginError("Your Google account email is not verified.");
      }

      const { token } = await findOrCreateGoogleUser({
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
      });

      return reply.redirect(
        `${frontendBase()}/login?access_token=${token}&token=${token}&returnTo=${encodeURIComponent(returnTo)}`,
      );
    } catch (err) {
      console.error("Google callback error:", err.message);
      return loginError("Google sign-in failed. Please try again.");
    }
  });

  // Google One Tap / ID-token sign-in. The ID token must be issued by Google
  // for THIS app's client id and carry a verified email — a bare email is
  // never accepted.
  fastify.post("/api/v1/auth/google", async (request, reply) => {
    const { credential } = request.body || {};
    if (!credential || typeof credential !== "string") {
      return fail(reply, 400, "validation", "A Google credential is required.");
    }

    const { clientId } = await getGoogleConfig();
    if (!clientId) return fail(reply, 503, "unavailable", "Google sign-in is not configured.");

    let payload = null;
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      );
      if (verifyRes.ok) payload = await verifyRes.json();
    } catch (err) {
      console.error("Google token verification error:", err.message);
    }

    const verified =
      payload &&
      payload.aud === clientId &&
      ["accounts.google.com", "https://accounts.google.com"].includes(payload.iss) &&
      (payload.email_verified === true || payload.email_verified === "true") &&
      Number(payload.exp) * 1000 > Date.now();

    if (!verified || !payload.email) {
      return fail(reply, 401, "unauthenticated", "Google sign-in could not be verified.");
    }

    let result;
    try {
      result = await findOrCreateGoogleUser({
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
      });
    } catch (err) {
      if (err.code === "account_suspended") return fail(reply, 403, "account_suspended", err.message);
      throw err;
    }
    const { user, token, profiles } = result;
    const safeUser = publicUser(user);

    return reply.send({
      ok: true,
      access_token: token,
      data: { token, user: safeUser, profiles },
      user: safeUser,
    });
  });

  // Saving Google OAuth credentials is an admin-only action.
  fastify.post("/api/v1/admin/auth/google-config", { preHandler: requireAdmin }, async (request, reply) => {
    const { clientId, clientSecret } = request.body || {};
    if (!clientId || !clientSecret) {
      return fail(reply, 400, "validation", "clientId and clientSecret are required.");
    }
    for (const [key, value, description] of [
      ["auth.google_client_id", clientId, "Google OAuth Client ID"],
      ["auth.google_client_secret", clientSecret, "Google OAuth Client Secret"],
    ]) {
      await prisma.systemSetting.upsert({
        where: { key },
        update: { value: String(value), is_public: false },
        create: { key, value: String(value), is_public: false, description },
      });
    }
    return reply.send({ ok: true, message: "Google credentials saved." });
  });

  /* ----------------------------------------------------------------------
   * Email sign-up: register → 6-digit code by email → verify-otp → token.
   * Registering never signs anyone in; the account stays
   * "pending_verification" until the code is confirmed.
   * -------------------------------------------------------------------- */

  async function createPendingUser(email, passwordHash, name) {
    const account = await prisma.account.create({
      data: { owner_user_id: "temp", country: "IN", market_code: "IN", currency: "INR", status: "active" },
    });
    const user = await prisma.user.create({
      data: {
        email,
        password_hash: passwordHash,
        role: "user",
        user_type: "subscriber",
        status: PENDING_STATUS,
        country: "IN",
        market_code: "IN",
        account_id: account.id,
      },
    });
    await prisma.account.update({ where: { id: account.id }, data: { owner_user_id: user.id } });
    await prisma.profile.create({
      data: { account_id: account.id, name: name || email.split("@")[0], is_primary: true, is_kids: false },
    });
    return user;
  }

  async function sendCode(email) {
    const code = issueOtp(email);
    const result = await sendVerificationCodeEmail(email, code);
    if (!result?.ok) console.warn(`[Signup] Verification email to ${email} was not delivered.`);
  }

  async function handleRegister(request, reply) {
    const { email, password, name } = request.body || {};
    const normalizedEmail = normalizeEmail(email);

    if (!EMAIL_RE.test(normalizedEmail)) {
      return fail(reply, 400, "validation", "Enter a valid email address.");
    }
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return fail(reply, 400, "validation", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (password.length > 128) {
      return fail(reply, 400, "validation", "Password is too long.");
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing && existing.status !== PENDING_STATUS) {
      return fail(reply, 409, "conflict", "An account with this email already exists. Sign in instead.");
    }

    const wait = otpCooldown(normalizedEmail);
    if (existing && wait > 0) {
      return fail(reply, 429, "rate_limited", `Please wait ${Math.ceil(wait / 1000)}s before trying again.`);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    if (existing) {
      // An unfinished sign-up: take the new password and send a fresh code.
      await prisma.user.update({ where: { id: existing.id }, data: { password_hash: passwordHash } });
    } else {
      await createPendingUser(normalizedEmail, passwordHash, name);
    }

    await sendCode(normalizedEmail);
    return reply.send({ ok: true, data: { email: normalizedEmail, verification_required: true } });
  }

  async function handleVerifyOtp(request, reply) {
    const { email, otp_code: otpCode, otpCode: otpCodeAlt } = request.body || {};
    const normalizedEmail = normalizeEmail(email);
    const code = String(otpCode ?? otpCodeAlt ?? "").trim();

    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return fail(reply, 400, "invalid_code", "That code is not valid.");
    if (user.status === "active") return fail(reply, 400, "already_verified", "This email is already verified.");
    if (user.status !== PENDING_STATUS) return fail(reply, 403, "account_suspended", "Your account is suspended.");
    if (!/^\d{6}$/.test(code)) return fail(reply, 400, "invalid_code", "Enter the 6-digit code from your email.");

    const outcome = checkOtp(normalizedEmail, code);
    if (outcome === "expired") return fail(reply, 400, "code_expired", "That code has expired. Request a new one.");
    if (outcome === "locked") return fail(reply, 429, "too_many_attempts", "Too many wrong codes. Request a new one.");
    if (outcome !== "ok") return fail(reply, 400, "invalid_code", "That code is not valid.");

    const activated = await prisma.user.update({
      where: { id: user.id },
      data: { status: "active", last_login_at: new Date() },
    });
    const token = generateToken(activated);
    const profiles = activated.account_id
      ? await prisma.profile.findMany({ where: { account_id: activated.account_id, is_archived: false } })
      : [];

    sendWelcomeEmail(activated.email).catch((err) =>
      console.warn("[WelcomeEmail] Non-blocking delivery warning:", err.message),
    );

    const safeUser = publicUser(activated);
    return reply.send({
      ok: true,
      access_token: token,
      data: { token, user: safeUser, profiles },
      user: safeUser,
    });
  }

  async function handleResendOtp(request, reply) {
    const normalizedEmail = normalizeEmail(request.body?.email);
    const user = EMAIL_RE.test(normalizedEmail)
      ? await prisma.user.findUnique({ where: { email: normalizedEmail } })
      : null;
    if (user?.status === "active") return fail(reply, 400, "already_verified", "This email is already verified.");

    const wait = otpCooldown(normalizedEmail);
    if (wait > 0) {
      return fail(reply, 429, "rate_limited", `Please wait ${Math.ceil(wait / 1000)}s before requesting another code.`);
    }
    if (user?.status === PENDING_STATUS) await sendCode(normalizedEmail);
    // Same answer whether or not the email is registered.
    return reply.send({ ok: true, data: { sent: true } });
  }

  async function handleResetRequest(request, reply) {
    const normalizedEmail = normalizeEmail(request.body?.email);
    const user = EMAIL_RE.test(normalizedEmail)
      ? await prisma.user.findUnique({ where: { email: normalizedEmail } })
      : null;

    if (user && user.status === "active") {
      const token = issueResetToken(user.id);
      const link = `${frontendBase()}/reset-password?token=${encodeURIComponent(token)}`;
      const result = await sendPasswordResetEmail(user.email, link);
      if (!result?.ok) console.warn(`[PasswordReset] Email to ${user.email} was not delivered.`);
    }
    // Never reveal whether the email has an account.
    return reply.send({ ok: true, data: { sent: true } });
  }

  async function handleResetPassword(request, reply) {
    const { reset_token: resetToken, resetToken: resetTokenAlt, new_password: newPassword, newPassword: newPasswordAlt } =
      request.body || {};
    const token = String(resetToken ?? resetTokenAlt ?? "");
    const password = newPassword ?? newPasswordAlt;

    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return fail(reply, 400, "validation", `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (password.length > 128) return fail(reply, 400, "validation", "Password is too long.");

    const userId = consumeResetToken(token);
    if (!userId) return fail(reply, 400, "invalid_token", "This reset link is invalid or has expired.");

    await prisma.user.update({
      where: { id: userId },
      data: { password_hash: await bcrypt.hash(password, 10) },
    });
    return reply.send({ ok: true, data: { reset: true } });
  }

  // Base44 SDK paths the frontend calls (/api/apps/:appId/auth/*) plus REST aliases.
  for (const prefix of ["/api/apps/:appId/auth", "/apps/:appId/auth", "/api/v1/auth"]) {
    fastify.post(`${prefix}/register`, handleRegister);
    fastify.post(`${prefix}/verify-otp`, handleVerifyOtp);
    fastify.post(`${prefix}/resend-otp`, handleResendOtp);
    fastify.post(`${prefix}/reset-password-request`, handleResetRequest);
    fastify.post(`${prefix}/reset-password`, handleResetPassword);
  }

  // Logout
  fastify.post("/api/v1/auth/logout", async (request, reply) => {
    return reply.send({ ok: true, data: { message: "Logged out successfully." } });
  });

  fastify.get("/api/apps/auth/logout", async (request, reply) => {
    const { from_url = "/" } = request.query || {};
    // Only return to this app: a relative path or the configured frontend.
    const target = String(from_url);
    const safe =
      (target.startsWith("/") && !target.startsWith("//")) || target.startsWith(frontendBase())
        ? target
        : "/";
    return reply.redirect(safe);
  });
}
