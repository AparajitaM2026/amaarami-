import crypto from "crypto";
import fs from "fs";
import { isAuthorizedSuperAdmin, requireAdmin, requireAuth } from "../lib/auth.js";
import { uploadFileToR2, createPresignedUploadUrl } from "../lib/r2.js";

// Members attach a screenshot or document to a ticket; only staff upload anything else.
const MEMBER_FILE_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const MEMBER_MAX_BYTES = 10 * 1024 * 1024;

export async function fileRoutes(fastify, options) {
  // Shared handler for multipart uploads streaming to Cloudflare R2
  async function handleFileUpload(request, reply) {
    try {
      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          ok: false,
          error: { code: "validation", message: "No file was uploaded." },
        });
      }

      const buffer = await data.toBuffer();
      let ext = data.filename ? data.filename.split(".").pop().replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin" : "bin";
      if (!(await isAuthorizedSuperAdmin(request.user))) {
        ext = MEMBER_FILE_TYPES[data.mimetype];
        if (!ext || buffer.length > MEMBER_MAX_BYTES) {
          return reply.status(400).send({
            ok: false,
            error: { code: "validation", message: "Upload a PNG, JPG, WebP or PDF of up to 10 MB." },
          });
        }
      }
      const cleanKey = `media/${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;

      console.log(`[Upload to R2] Storing file: ${data.filename} (${data.mimetype}, ${buffer.length} bytes) -> Key: ${cleanKey}`);

      const result = await uploadFileToR2({
        key: cleanKey,
        body: buffer,
        contentType: data.mimetype || "application/octet-stream",
      });

      return reply.send({
        ok: true,
        data: result,
        file_url: result.file_url,
        file_key: result.file_key,
        file_uri: result.file_url,
      });
    } catch (err) {
      console.error("[Upload Error]:", err);
      return reply.status(500).send({
        ok: false,
        error: { code: "server", message: err.message },
      });
    }
  }

  // 1. Direct REST upload endpoint
  fastify.post("/api/v1/files/upload", { preHandler: requireAuth }, handleFileUpload);

  // 2. Base44 compatibility endpoints
  fastify.post("/api/apps/:appId/integrations/Core/UploadPublicFile", { preHandler: requireAuth }, handleFileUpload);
  fastify.post("/api/apps/:appId/integrations/Core/UploadPrivateFile", { preHandler: requireAuth }, handleFileUpload);
  fastify.post("/api/integrations/Core/UploadPublicFile", { preHandler: requireAuth }, handleFileUpload);
  fastify.post("/api/integrations/Core/UploadPrivateFile", { preHandler: requireAuth }, handleFileUpload);

  // 3. Signed URL generation
  fastify.post("/api/apps/:appId/integrations/Core/CreateFileSignedUrl", async (request, reply) => {
    const { file_uri } = request.body || {};
    return reply.send({
      signed_url: file_uri || "",
    });
  });

  // 4. Local High-Speed Media Streamer (HTTP 206 Partial Content Range Streaming)
  fastify.get("/api/v1/media/stream/:slug", async (request, reply) => {
    const { slug } = request.params;
    let localFilePath = null;
    if (slug === "abak-biye") {
      localFilePath = "E:\\Movies\\OTT SVOD Platform\\ABAK BIYE\\deliverables\\Abak Biye.mp4";
    } else if (slug === "alo") {
      localFilePath = "E:\\Movies\\OTT SVOD Platform\\Alo\\deliverables\\Alo Nishani Production.mp4";
    }

    if (!localFilePath || !fs.existsSync(localFilePath)) {
      return reply.status(404).send("Media file not found locally");
    }

    const stat = fs.statSync(localFilePath);
    const range = request.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunksize = end - start + 1;
      const stream = fs.createReadStream(localFilePath, { start, end });
      return reply
        .code(206)
        .header("Content-Range", `bytes ${start}-${end}/${stat.size}`)
        .header("Accept-Ranges", "bytes")
        .header("Content-Length", chunksize)
        .header("Content-Type", "video/mp4")
        .send(stream);
    } else {
      return reply
        .code(200)
        .header("Content-Length", stat.size)
        .header("Content-Type", "video/mp4")
        .header("Accept-Ranges", "bytes")
        .send(fs.createReadStream(localFilePath));
    }
  });

  // 4. Presigned upload URL for direct large video uploads
  fastify.post("/api/v1/files/presigned-url", { preHandler: requireAdmin }, async (request, reply) => {
    const { filename, content_type = "video/mp4" } = request.body || {};
    if (!filename) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "filename is required." },
      });
    }

    const ext = filename.split(".").pop();
    const cleanKey = `videos/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;

    const res = await createPresignedUploadUrl({
      key: cleanKey,
      contentType: content_type,
    });

    return reply.send({ ok: true, data: res });
  });
}
