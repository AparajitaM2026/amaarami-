import Fastify from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import multipart from "@fastify/multipart";
import dotenv from "dotenv";
import { authMiddleware } from "./lib/auth.js";
import { authRoutes } from "./routes/auth.routes.js";
import { catalogRoutes } from "./routes/catalog.routes.js";
import { playbackRoutes } from "./routes/playback.routes.js";
import { profileRoutes } from "./routes/profiles.routes.js";
import { plansRoutes } from "./routes/plans.routes.js";
import { shortsRoutes } from "./routes/shorts.routes.js";
import { liveRoutes, watchlistRoutes, systemRoutes } from "./routes/live.routes.js";
import { fileRoutes } from "./routes/files.routes.js";
import { bridgeRoutes } from "./routes/bridge.routes.js";
import { paymentsRoutes } from "./routes/payments.routes.js";
import { startScheduler } from "./lib/cron.js";

dotenv.config();

const fastify = Fastify({
  logger: true,
});

await fastify.register(cors, {
  origin: true,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
});

await fastify.register(sensible);
await fastify.register(multipart, {
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB upload limit
  },
});

// Global authentication extractor
fastify.addHook("preHandler", authMiddleware);

// Register routes
await fastify.register(systemRoutes);
await fastify.register(authRoutes);
await fastify.register(catalogRoutes);
await fastify.register(playbackRoutes);
await fastify.register(profileRoutes);
await fastify.register(plansRoutes);
await fastify.register(shortsRoutes);
await fastify.register(liveRoutes);
await fastify.register(watchlistRoutes);
await fastify.register(fileRoutes);
await fastify.register(bridgeRoutes);
await fastify.register(paymentsRoutes);

const PORT = Number(process.env.PORT) || 4000;
const HOST = "0.0.0.0";

const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: HOST });
    console.log(`\n🚀 [AmarAmi] Server running at http://localhost:${PORT}`);
    console.log(`📡 Connected to Neon PostgreSQL Database`);
    startScheduler();
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
