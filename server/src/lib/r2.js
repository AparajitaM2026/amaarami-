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
