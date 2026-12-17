import fs from 'fs';
import path from 'path';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.R2_BUCKET_NAME || 'svod-platform-data';
const PUBLIC_URL = process.env.R2_PUBLIC_URL || 'https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev';

const SHORTS_DIR = 'D:/Shorts- Dipannita';
const ART_DIR = path.join(SHORTS_DIR, 'Artwork');
const PROGRESS_FILE = 'D:/projects/binodanplus/server/data/shorts_upload_progress.json';

// Clean title for display
function cleanTitle(rawName) {
  let title = rawName
    .replace(/\.mp4$/i, '')
    .replace(/\(online-video-cutter\.com\)/gi, '')
    .replace(/_ART_1080x1920$/i, '')
    .trim();

  // Remove leading numbers like "1." or "12 " or "_"
  title = title.replace(/^[_0-9.\s]+/, '').trim();
  // Remove trailing (1) or (2)
  title = title.replace(/\s*\(\d+\)$/, '').trim();

  return title || rawName.replace(/\.mp4$/i, '');
}

// Create safe ascii slug for R2 key
function makeSafeKey(index, name, ext) {
  const pad = String(index + 1).padStart(4, '0');
  const safe = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `bn_sht_${pad}_${safe || 'clip'}.${ext}`;
}

async function fileExistsInR2(r2Key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: r2Key }));
    return true;
  } catch (e) {
    return false;
  }
}

async function uploadFileToR2(localPath, r2Key, contentType) {
  if (!fs.existsSync(localPath)) return null;

  const exists = await fileExistsInR2(r2Key);
  if (exists) {
    return `${PUBLIC_URL}/${r2Key}`;
  }

  const stream = fs.createReadStream(localPath);
  const uploader = new Upload({
    client,
    params: {
      Bucket: BUCKET,
      Key: r2Key,
      Body: stream,
      ContentType: contentType,
    },
    partSize: 10 * 1024 * 1024,
    queueSize: 4,
  });

  await uploader.done();
  return `${PUBLIC_URL}/${r2Key}`;
}

async function main() {
  console.log(`🎬 === BENGALI SHORTS CLOUDFLARE R2 UPLOADER & INGESTION ===`);
  console.log(`Source Folder: ${SHORTS_DIR}`);
  console.log(`Artwork Folder: ${ART_DIR}`);
  console.log(`R2 Bucket: ${BUCKET}\n`);

  let progress = {};
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      progress = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
    } catch (e) {
        // Best effort: carry on without it.
      }
  }

  const videoFiles = fs.readdirSync(SHORTS_DIR).filter(f => f.toLowerCase().endsWith('.mp4'));
  const artFiles = fs.existsSync(ART_DIR) ? fs.readdirSync(ART_DIR) : [];

  const artMap = new Map();
  artFiles.forEach(art => {
    const base = art.replace(/_ART_1080x1920\.(jpg|jpeg|png)$/i, '').trim().toLowerCase();
    artMap.set(base, art);
  });

  console.log(`Total Shorts to Process: ${videoFiles.length}`);

  let uploadedCount = Object.keys(progress).length;
  console.log(`Previously Processed: ${uploadedCount}`);

  for (let i = 0; i < videoFiles.length; i++) {
    const vFile = videoFiles[i];
    const baseName = path.parse(vFile).name.trim().toLowerCase();

    // Check if already completed
    if (progress[vFile] && progress[vFile].completed) {
      continue;
    }

    // Find artwork
    let matchedArt = artMap.get(baseName);
    if (!matchedArt) {
      for (const [key, val] of artMap.entries()) {
        if (key === baseName || key.startsWith(baseName) || baseName.startsWith(key)) {
          matchedArt = val;
          break;
        }
      }
    }

    const title = cleanTitle(vFile);
    const videoKey = `shorts/video/${makeSafeKey(i, title, 'mp4')}`;
    const artKey = `shorts/artwork/${makeSafeKey(i, title, 'jpg')}`;

    const videoPath = path.join(SHORTS_DIR, vFile);
    const artPath = matchedArt ? path.join(ART_DIR, matchedArt) : null;

    try {
      process.stdout.write(`[${i + 1}/${videoFiles.length}] Uploading "${title}"... `);

      // Upload Artwork
      let artUrl = null;
      if (artPath && fs.existsSync(artPath)) {
        artUrl = await uploadFileToR2(artPath, artKey, 'image/jpeg');
      }

      // Upload Video
      const videoUrl = await uploadFileToR2(videoPath, videoKey, 'video/mp4');

      // Ingest into Neon PostgreSQL Short model
      // Use existing record or create
      const existingShort = await prisma.short.findFirst({
        where: { playback_url: videoUrl },
      });

      let shortRecord;
      if (existingShort) {
        shortRecord = await prisma.short.update({
          where: { id: existingShort.id },
          data: {
            title,
            thumbnail_url: artUrl || existingShort.thumbnail_url,
            status: 'published',
          },
        });
      } else {
        shortRecord = await prisma.short.create({
          data: {
            title,
            description: `Exclusive Bengali short on AmaarAmi: ${title}`,
            playback_url: videoUrl,
            thumbnail_url: artUrl || '',
            duration_sec: 30,
            status: 'published',
            likes_count: 0,
            views_count: 0,
          },
        });
      }

      progress[vFile] = {
        completed: true,
        short_id: shortRecord.id,
        title,
        videoUrl,
        artUrl,
        key: videoKey,
      };

      // Save progress periodically
      fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
      console.log(`✅ Done (DB ID: ${shortRecord.id})`);
    } catch (err) {
      console.error(`\n❌ Error processing ${vFile}:`, err.message);
    }
  }

  console.log(`\n🎉 ALL SHORTS PROCESSED AND LIVE ON AMAARAMI!`);
}

main().catch(err => {
  console.error('\n❌ FATAL ERROR IN SHORTS UPLOADER:', err);
  process.exit(1);
});
