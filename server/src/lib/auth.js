import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "binodanplus_super_secure_jwt_secret_svod_2026_x99a";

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

export async function authMiddleware(request, reply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return; // anonymous request allowed on public routes
  }

  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);
  if (decoded) {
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
  if (!request.user || request.user.role !== "admin") {
    return reply.status(403).send({
      ok: false,
      error: { code: "forbidden", message: "Admin access required." },
    });
  }
}
