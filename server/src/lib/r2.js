import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import dotenv from "dotenv";

dotenv.config();

function getS3Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export async function uploadFileToR2({ key, body, contentType }) {
  const client = getS3Client();
  const bucketName = process.env.R2_BUCKET_NAME || "binodanplus";
  const publicBaseUrl = process.env.R2_PUBLIC_URL || "";

  if (!client) {
    // Fallback if credentials not yet configured
    return {
      file_key: key,
      file_url: `${publicBaseUrl}/${key}`,
    };
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  await client.send(command);

  return {
    file_key: key,
    file_url: `${publicBaseUrl}/${key}`,
  };
}

export async function createPresignedUploadUrl({ key, contentType, expiresIn = 3600 }) {
  const client = getS3Client();
  const bucketName = process.env.R2_BUCKET_NAME || "binodanplus";
  const publicBaseUrl = process.env.R2_PUBLIC_URL || "";

  if (!client) {
    return {
      upload_url: "",
      file_url: `${publicBaseUrl}/${key}`,
      file_key: key,
    };
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: contentType,
  });

  const upload_url = await getSignedUrl(client, command, { expiresIn });

  return {
    upload_url,
    file_url: `${publicBaseUrl}/${key}`,
    file_key: key,
  };
}

/**
 * A short-lived signed link for a video stored in R2, so the player gets a
 * link that stops working after `expiresIn` seconds instead of a permanent
 * public one. Links not in this bucket (or when R2 keys are missing) come
 * back unchanged.
 */
export async function signStoredVideoUrl(url, { expiresIn = 6 * 3600 } = {}) {
  const client = getS3Client();
  const publicBaseUrl = (process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
  if (!client || !url || !publicBaseUrl || !String(url).startsWith(`${publicBaseUrl}/`)) return url;

  const key = decodeURIComponent(String(url).slice(publicBaseUrl.length + 1).split("?")[0]);
  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME || "binodanplus",
    Key: key,
  });
  try {
    return await getSignedUrl(client, command, { expiresIn });
  } catch (err) {
    console.warn("[R2] Could not sign video link:", err.message);
    return url;
  }
}
