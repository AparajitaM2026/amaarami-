import fs from 'fs';
import path from 'path';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import dotenv from 'dotenv';

dotenv.config();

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

async function fileExistsInR2(r2Key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: r2Key }));
    return true;
  } catch (e) {
    return false;
  }
}

async function uploadFile(localPath, r2Key, contentType) {
  if (!fs.existsSync(localPath)) {
    console.error(`❌ Local file not found: ${localPath}`);
    return null;
  }

  const stat = fs.statSync(localPath);
  const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);

  const exists = await fileExistsInR2(r2Key);
  if (exists) {
    console.log(`⏩ [Skipping] Already live on R2: ${r2Key} (${sizeMB} MB)`);
    return `${PUBLIC_URL}/${r2Key}`;
  }

  console.log(`\n⬆️ [Uploading] ${r2Key} (${sizeMB} MB)...`);
  
  const stream = fs.createReadStream(localPath);
  const parallelUploads3 = new Upload({
    client,
    params: {
      Bucket: BUCKET,
      Key: r2Key,
      Body: stream,
      ContentType: contentType,
    },
    partSize: 20 * 1024 * 1024, // 20 MB parts
    queueSize: 6, // 6 concurrent streams
  });

  parallelUploads3.on('httpUploadProgress', (progress) => {
    if (progress.total) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      process.stdout.write(`\rProgress: ${pct}% (${(progress.loaded / (1024 * 1024)).toFixed(1)} / ${sizeMB} MB)`);
    }
  });

  await parallelUploads3.done();
  console.log(`\n✅ [Uploaded] ${r2Key}`);
  return `${PUBLIC_URL}/${r2Key}`;
}

async function main() {
  console.log(`🚀 Starting Cloudflare R2 Upload for 3 New Bengali Titles...`);
  console.log(`Target Bucket: ${BUCKET}`);
  console.log(`Public CDN: ${PUBLIC_URL}\n`);

  const urlsFile = 'D:/projects/binodanplus/server/data/uploaded_r2_urls.json';
  let uploadedUrls = {};
  if (fs.existsSync(urlsFile)) {
    try {
      uploadedUrls = JSON.parse(fs.readFileSync(urlsFile, 'utf8'));
    } catch (e) {
        // Best effort: carry on without it.
      }
  }

  // ==========================================
  // 1. BN-MOV-0005: ANUTAPTA
  // ==========================================
  console.log(`\n========================================`);
  console.log(`1. Processing BN-MOV-0005: ANUTAPTA`);
  console.log(`========================================`);
  const anutaptaArtDir = 'E:/Movies/OTT SVOD Platform/ANUTAPTA/deliverables/BN-MOV-0005_Anutapta/02_Artwork';
  const anutaptaArtFiles = [
    { file: 'BN-MOV-0005_POSTER_2x3.jpg', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_POSTER_2x3.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0005_HERO-TITLED_16x9.jpg', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO-TITLED_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0005_HERO_16x9.jpg', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0005_THUMB_16x9.jpg', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_THUMB_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0005_LOGO_bn.png', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_LOGO_bn.png', type: 'image/png' },
    { file: 'BN-MOV-0005_LOGO_en.png', key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_LOGO_en.png', type: 'image/png' },
  ];

  for (const art of anutaptaArtFiles) {
    const p = path.join(anutaptaArtDir, art.file);
    uploadedUrls[`anutapta_${art.file}`] = await uploadFile(p, art.key, art.type);
  }

  const anutaptaTrailer = 'E:/Movies/OTT SVOD Platform/ANUTAPTA/deliverables/BN-MOV-0005_Anutapta/01_Video/BN-MOV-0005_TRL_bn.mp4';
  uploadedUrls['anutapta_trailer'] = await uploadFile(anutaptaTrailer, 'titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4', 'video/mp4');

  const anutaptaMaster = 'E:/Movies/OTT SVOD Platform/ANUTAPTA/deliverables/anutapta FOR MX.mp4';
  uploadedUrls['anutapta_master'] = await uploadFile(anutaptaMaster, 'titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4', 'video/mp4');

  // ==========================================
  // 2. BN-MOV-0003: ALOKKHI
  // ==========================================
  console.log(`\n========================================`);
  console.log(`2. Processing BN-MOV-0003: ALOKKHI`);
  console.log(`========================================`);
  const alokkhiArtDir = 'E:/Movies/OTT SVOD Platform/Alokkhi/deliverables/BN-MOV-0003_Alokkhi/02_Artwork';
  const alokkhiArtFiles = [
    { file: 'Alokkhi    1033X1500 copy.jpg', key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_POSTER_2x3.jpg', type: 'image/jpeg' },
    { file: 'Alokkhi  1920x1080 copy.jpg', key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg', type: 'image/jpeg' },
    { file: 'Alokkhi Poster.jpg', key: 'titles/BN-MOV-0003/artwork/Alokkhi_Poster.jpg', type: 'image/jpeg' },
    { file: 'Alokkhi Poster 2.jpg', key: 'titles/BN-MOV-0003/artwork/Alokkhi_Poster_2.jpg', type: 'image/jpeg' },
  ];

  for (const art of alokkhiArtFiles) {
    const p = path.join(alokkhiArtDir, art.file);
    uploadedUrls[`alokkhi_${art.file}`] = await uploadFile(p, art.key, art.type);
  }
  // Also register landscape and thumb pointing to the 1920x1080 image
  uploadedUrls['alokkhi_landscape'] = `${PUBLIC_URL}/titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg`;
  uploadedUrls['alokkhi_thumb'] = `${PUBLIC_URL}/titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg`;

  const alokkhiTrailer = 'E:/Movies/OTT SVOD Platform/Alokkhi/deliverables/BN-MOV-0003_Alokkhi/01_Video/BN-MOV-0003_TRL_bn.mp4';
  uploadedUrls['alokkhi_trailer'] = await uploadFile(alokkhiTrailer, 'titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4', 'video/mp4');

  const alokkhiMaster = 'E:/Movies/OTT SVOD Platform/Alokkhi/deliverables/Alokkhi OTT FUNPRIME.mp4';
  uploadedUrls['alokkhi_master'] = await uploadFile(alokkhiMaster, 'titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4', 'video/mp4');

  // ==========================================
  // 3. BN-MOV-0004: ALPO PREMER GALPO
  // ==========================================
  console.log(`\n========================================`);
  console.log(`3. Processing BN-MOV-0004: ALPO PREMER GALPO`);
  console.log(`========================================`);
  const alpoArtDir = 'E:/Movies/OTT SVOD Platform/Alpo Premer Galpo/deliverables/BN-MOV-0004_Alpo-Premer-Galpo/02_Artwork';
  const alpoArtFiles = [
    { file: 'BN-MOV-0004_POSTER_2x3.jpg', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_POSTER_2x3.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0004_HERO-TITLED_16x9.jpg', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO-TITLED_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0004_HERO_16x9.jpg', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0004_THUMB_16x9.jpg', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_THUMB_16x9.jpg', type: 'image/jpeg' },
    { file: 'BN-MOV-0004_LOGO_bn.png', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_LOGO_bn.png', type: 'image/png' },
    { file: 'BN-MOV-0004_LOGO_en.png', key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_LOGO_en.png', type: 'image/png' },
  ];

  for (const art of alpoArtFiles) {
    const p = path.join(alpoArtDir, art.file);
    uploadedUrls[`alpo_${art.file}`] = await uploadFile(p, art.key, art.type);
  }

  const alpoTrailer = 'E:/Movies/OTT SVOD Platform/Alpo Premer Galpo/deliverables/BN-MOV-0004_Alpo-Premer-Galpo/01_Video/BN-MOV-0004_TRL_bn.mp4';
  uploadedUrls['alpo_trailer'] = await uploadFile(alpoTrailer, 'titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4', 'video/mp4');

  const alpoMaster = 'E:/Movies/OTT SVOD Platform/Alpo Premer Galpo/deliverables/Alpo Premer Galpo.mp4';
  uploadedUrls['alpo_master'] = await uploadFile(alpoMaster, 'titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4', 'video/mp4');

  fs.writeFileSync(urlsFile, JSON.stringify(uploadedUrls, null, 2));
  console.log(`\n🎉 ALL 3 TITLES DELIVERABLES UPLOADED TO CLOUDFLARE R2!`);
}

main().catch(err => {
  console.error('\n❌ UPLOAD ERROR:', err);
  process.exit(1);
});
