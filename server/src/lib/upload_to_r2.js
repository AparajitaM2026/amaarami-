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
  const stat = fs.statSync(localPath);
  const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);

  const exists = await fileExistsInR2(r2Key);
  if (exists) {
    console.log(`⏩ [Skipping] Already live on R2: ${r2Key} (${sizeMB} MB)`);
    return `${PUBLIC_URL}/${r2Key}`;
  }

  console.log(`\n[Uploading] ${r2Key} (${sizeMB} MB)...`);
  
  const stream = fs.createReadStream(localPath);
  const parallelUploads3 = new Upload({
    client,
    params: {
      Bucket: BUCKET,
      Key: r2Key,
      Body: stream,
      ContentType: contentType,
    },
    partSize: 25 * 1024 * 1024, // 25 MB parts for smooth high-speed streaming
    queueSize: 4,
  });

  parallelUploads3.on('httpUploadProgress', (progress) => {
    if (progress.total) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      process.stdout.write(`\rProgress: ${pct}% (${(progress.loaded / (1024 * 1024)).toFixed(1)} / ${sizeMB} MB)`);
    }
  });

  await parallelUploads3.done();
  console.log(`\n✅ Completed: ${PUBLIC_URL}/${r2Key}`);
  return `${PUBLIC_URL}/${r2Key}`;
}

async function run() {
  console.log(`=== STARTING DIRECT R2 UPLOAD FOR TITLES ===`);
  const uploadedUrls = {};

  // 1. ABAK BIYE (BN-MOV-0001) Artworks
  const abakArt = 'E:/Movies/OTT SVOD Platform/ABAK BIYE/deliverables/BN-MOV-0001_Abak-Biye/02_Artwork';
  for (const f of fs.readdirSync(abakArt)) {
    const ext = path.extname(f).toLowerCase();
    const ct = ext === '.png' ? 'image/png' : 'image/jpeg';
    uploadedUrls[`abak_${f}`] = await uploadFile(path.join(abakArt, f), `titles/BN-MOV-0001/artwork/${f}`, ct);
  }

  // Trailer Abak Biye
  const abakTrl = 'E:/Movies/OTT SVOD Platform/ABAK BIYE/deliverables/BN-MOV-0001_Abak-Biye/Trailer/BN-MOV-0001_TRL_bn.mp4';
  if (fs.existsSync(abakTrl)) {
    uploadedUrls['abak_trailer'] = await uploadFile(abakTrl, 'titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4', 'video/mp4');
  }

  // 2. ALO (BN-MOV-0002) Artworks
  const aloArt = 'E:/Movies/OTT SVOD Platform/Alo/deliverables/BN-MOV-0002_Alo/02_Artwork';
  for (const f of fs.readdirSync(aloArt)) {
    const ext = path.extname(f).toLowerCase();
    const ct = ext === '.png' ? 'image/png' : 'image/jpeg';
    uploadedUrls[`alo_${f}`] = await uploadFile(path.join(aloArt, f), `titles/BN-MOV-0002/artwork/${f}`, ct);
  }

  // Trailer Alo
  const aloTrl = 'E:/Movies/OTT SVOD Platform/Alo/deliverables/BN-MOV-0002_Alo/Trailer/BN-MOV-0002_TRL_bn.mp4';
  if (fs.existsSync(aloTrl)) {
    uploadedUrls['alo_trailer'] = await uploadFile(aloTrl, 'titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4', 'video/mp4');
  }

  // Subtitles Alo
  const aloSubs = 'E:/Movies/OTT SVOD Platform/Alo/deliverables/BN-MOV-0002_Alo/03_Subtitles';
  for (const f of fs.readdirSync(aloSubs)) {
    if (f.endsWith('.srt')) {
      uploadedUrls[`alo_sub_${f}`] = await uploadFile(path.join(aloSubs, f), `titles/BN-MOV-0002/subtitles/${f}`, 'text/plain');
    }
  }

  // 3. MASTER VIDEOS
  // Alo Master (1.65 GB)
  const aloMaster = 'E:/Movies/OTT SVOD Platform/Alo/deliverables/Alo Nishani Production.mp4';
  if (fs.existsSync(aloMaster)) {
    uploadedUrls['alo_master'] = await uploadFile(aloMaster, 'titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4', 'video/mp4');
  }

  // Abak Biye Master (9.18 GB)
  const abakMaster = 'E:/Movies/OTT SVOD Platform/ABAK BIYE/deliverables/Abak Biye.mp4';
  if (fs.existsSync(abakMaster)) {
    uploadedUrls['abak_master'] = await uploadFile(abakMaster, 'titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4', 'video/mp4');
  }

  fs.writeFileSync('D:/projects/binodanplus/server/data/uploaded_r2_urls.json', JSON.stringify(uploadedUrls, null, 2));
  console.log(`\n🎉 ALL FILES SUCCESSFULLY UPLOADED TO CLOUDFLARE R2!`);
}

run().catch(err => {
  console.error('\n❌ UPLOAD FAILED:', err);
});
