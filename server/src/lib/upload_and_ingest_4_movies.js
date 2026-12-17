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
    partSize: 20 * 1024 * 1024,
    queueSize: 6,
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

async function getOrCreateGenre(name, slug) {
  let g = await prisma.genre.findUnique({ where: { slug } });
  if (!g) {
    g = await prisma.genre.create({
      data: { name, slug },
    });
  }
  return g;
}

async function attachGenres(titleId, genrePairs) {
  for (const { name, slug } of genrePairs) {
    const genre = await getOrCreateGenre(name, slug);
    const existing = await prisma.titleGenre.findFirst({
      where: { title_id: titleId, genre_id: genre.id },
    });
    if (!existing) {
      await prisma.titleGenre.create({
        data: { title_id: titleId, genre_id: genre.id },
      });
    }
  }
}

const MOVIES_CONFIG = [
  {
    code: 'BN-MOV-0006',
    slug: 'ardhonari',
    titleBn: 'অর্ধনারী',
    titleEn: 'Ardhonari',
    year: 2024,
    runtimeMin: 11,
    durationSec: 631,
    rating: 'U/A 13+',
    genres: [
      { name: 'Drama', slug: 'drama' },
      { name: 'Social', slug: 'social' },
    ],
    shortSynopsisEn: 'Mocked and shunned for being transgender, Maya still steps in to help the very people who insult her.',
    longSynopsisEn: 'Maya is a transgender woman who has grown up fighting the cruelty of the society around her. Wherever she goes she is insulted, laughed at and kept at a distance, even by people who claim to worship the divine union of Shiva and Parvati. Yet when danger comes to those who mocked her, it is Maya who stands by them. A short drama about dignity, prejudice and kindness.',
    shortSynopsisBn: 'রূপান্তরকামী বলে সমাজের চোখে অপমানিত মায়া, বিপদের দিনে সেই অপমানকারীদের পাশেই এসে দাঁড়ায়।',
    cast: ['Ankit Singh', 'Subrata Sardar', 'Nisha Mondal', 'Prithwijeet Seth'],
    director: 'Arijit Aari',
    producer: 'RK Film Entertainment',
    writer: 'Arijeet',
    musicDirector: 'Soumyadip Pramanik',
    productionHouse: 'RK Film Entertainment',
    artDir: 'D:/OTT SVOD Platform/Ardhonari/deliverables/BN-MOV-0006_Ardhonari/02_Artwork',
    trailerFile: 'D:/OTT SVOD Platform/Ardhonari/deliverables/BN-MOV-0006_Ardhonari/01_Video/BN-MOV-0006_TRL_bn.mp4',
    masterFile: 'D:/OTT SVOD Platform/New folder/Ardhonari - cine movie/Ardhonari With Animation Logo.mp4',
  },
  {
    code: 'BN-MOV-0007',
    slug: 'atithi',
    titleBn: 'অতিথি',
    titleEn: 'Atithi',
    year: 2022,
    runtimeMin: 8,
    durationSec: 435,
    rating: 'U/A 7+',
    genres: [
      { name: 'Drama', slug: 'drama' },
      { name: 'Family', slug: 'family' },
      { name: 'Mystery', slug: 'mystery' },
    ],
    shortSynopsisEn: 'When his old father visits from the village, a city son is caught between a cold wife and a loving parent, until one phone call.',
    longSynopsisEn: "Khoka lives in the city with his wife and little son, far from his ageing parents in the village. When word comes that his father is visiting, Khoka's wife makes it clear the old man must not stay more than a day. The father arrives with the coconut sweets his wife stayed up all night to make, full of love and worry for his son, while Khoka nervously makes excuses. Then a single phone call changes everything he thought he knew about this visit. A short, haunting drama about family, neglect and regret.",
    shortSynopsisBn: 'গ্রাম থেকে ছেলের শহরের বাড়িতে বেড়াতে আসেন বৃদ্ধ বাবা, কিন্তু এই আসার পিছনে লুকিয়ে আছে এক অপ্রত্যাশিত সত্য।',
    cast: ['Anindita', 'Dibyendu', 'Tapan Majumdar', 'Master Adhyayan'],
    director: 'R.D. Ranajit',
    producer: 'Subir Ghosh',
    writer: 'R.D. Ranajit',
    musicDirector: 'Soumita Movies',
    productionHouse: 'Soumita Movies',
    artDir: 'D:/OTT SVOD Platform/Atithi/deliverables/BN-MOV-0007_Atithi/02_Artwork',
    trailerFile: 'D:/OTT SVOD Platform/Atithi/deliverables/BN-MOV-0007_Atithi/01_Video/BN-MOV-0007_TRL_bn.mp4',
    masterFile: 'D:/OTT SVOD Platform/New folder/Atithi/Atithi _ অতিথি _ New Bengali Short Film _ R.D.Ranajit _ Soumita Movies.mp4',
  },
  {
    code: 'BN-MOV-0008',
    slug: 'beti',
    titleBn: 'বেটি',
    titleEn: 'Beti',
    year: 2026,
    runtimeMin: 20,
    durationSec: 1155,
    rating: 'U/A 13+',
    genres: [
      { name: 'Drama', slug: 'drama' },
      { name: 'Family', slug: 'family' },
      { name: 'Social', slug: 'social' },
    ],
    shortSynopsisEn: "Young Rozina works at a brick kiln to pay for her sick father's treatment, but poverty is a battle she cannot win alone.",
    longSynopsisEn: "Rozina is a young girl from a poor riverside village. When her father falls seriously ill, she takes on hard work at the local brick kiln to pay for his treatment. Every rupee counts, yet the money is never enough, and the family's struggle grows heavier by the day. A moving short drama about a daughter's love, poverty and loss.",
    shortSynopsisBn: 'অসুস্থ বাবার চিকিৎসার খরচ জোগাতে ছোট্ট রোজিনা ইটভাটায় কাজ নেয়, কিন্তু অভাবের সঙ্গে লড়াই সহজ নয়।',
    cast: ['Nishani Sharma', 'Pranab Kumar', 'Priyanka', 'Prithwijeet Seth', 'Jaydeb Sharma'],
    director: 'Arijit Aari',
    producer: 'Dali Sharma (Pakhi)',
    writer: 'Arijeet',
    musicDirector: 'Soumyadip Pramanik',
    productionHouse: 'Nishani Production',
    artDir: 'D:/OTT SVOD Platform/Beti/deliverables/BN-MOV-0008_Beti/02_Artwork',
    trailerFile: 'D:/OTT SVOD Platform/Beti/deliverables/BN-MOV-0008_Beti/01_Video/BN-MOV-0008_TRL_bn.mp4',
    masterFile: 'D:/OTT SVOD Platform/New folder/Beti/BETI.mp4',
  },
  {
    code: 'BN-MOV-0009',
    slug: 'bhagyer-porihas',
    titleBn: 'ভাগ্যের পরিহাস',
    titleEn: 'Bhagyer Porihas',
    year: 2022,
    runtimeMin: 19,
    durationSec: 1095,
    rating: 'U/A 7+',
    genres: [
      { name: 'Drama', slug: 'drama' },
      { name: 'Social', slug: 'social' },
    ],
    shortSynopsisEn: 'A struggling young actor gets the call of a lifetime from a famous director, but fate has a cruel twist waiting for him.',
    longSynopsisEn: 'Rejected at every audition and told his talent means nothing without experience, a young actor in Kolkata refuses to give up. Then a phone call seems to change everything: a well-known director wants him as the lead in his next film. As he celebrates with his girlfriend and gets ready to leave his rented room, the pressure of unpaid rent, her family and his own dreams closes in, and fate has plans of its own. An emotional short film about struggle, hope and the artist who never gives up.',
    shortSynopsisBn: 'অডিশনে বারবার ব্যর্থ এক তরুণ অভিনেতার কাছে আসে স্বপ্নপূরণের ফোন, কিন্তু ভাগ্য তার জন্য রেখেছে অন্য পরিহাস।',
    cast: ['Suman', 'Tanmoy Mondal', 'Antara', 'Raju'],
    director: 'Santanu Banerjee',
    producer: 'Tanmoy Mondal',
    writer: 'Santanu Banerjee',
    musicDirector: 'Tanmoy Mondal',
    productionHouse: 'The Tanmoy Mondal Entertainment',
    artDir: 'D:/OTT SVOD Platform/Bhagyer Porihas/deliverables/BN-MOV-0009_Bhagyer-Porihas/02_Artwork',
    trailerFile: 'D:/OTT SVOD Platform/Bhagyer Porihas/deliverables/BN-MOV-0009_Bhagyer-Porihas/01_Video/BN-MOV-0009_TRL_bn.mp4',
    masterFile: 'D:/OTT SVOD Platform/New folder/Bhagyer Porihas/Bhagyer Porihas    Emotional short film   Santanu Banerjee   TTME.mp4',
  },
];

async function main() {
  console.log('🚀 Starting Cloudflare R2 Upload & Neon Ingestion for 4 New Movies...');
  console.log(`Bucket: ${BUCKET}`);
  console.log(`Public CDN: ${PUBLIC_URL}\n`);

  const adminStorePath = 'D:/projects/binodanplus/server/data/admin_store.json';
  let adminStoreData = {};
  if (fs.existsSync(adminStorePath)) {
    try {
      adminStoreData = JSON.parse(fs.readFileSync(adminStorePath, 'utf8'));
    } catch (e) {
        // Best effort: carry on without it.
      }
  }
  if (!adminStoreData.title_credits) adminStoreData.title_credits = {};
  if (!adminStoreData.title_timecodes) adminStoreData.title_timecodes = {};
  if (!adminStoreData.artworks) adminStoreData.artworks = [];

  for (const m of MOVIES_CONFIG) {
    console.log(`\n========================================`);
    console.log(`Processing ${m.code}: ${m.titleEn} (${m.titleBn})`);
    console.log(`========================================`);

    // 1. Upload Artworks
    const artFiles = [
      { name: `${m.code}_POSTER_2x3.jpg`, key: `titles/${m.code}/artwork/${m.code}_POSTER_2x3.jpg`, type: 'image/jpeg', slot: 'poster' },
      { name: `${m.code}_HERO-TITLED_16x9.jpg`, key: `titles/${m.code}/artwork/${m.code}_HERO-TITLED_16x9.jpg`, type: 'image/jpeg', slot: 'landscape' },
      { name: `${m.code}_HERO_16x9.jpg`, key: `titles/${m.code}/artwork/${m.code}_HERO_16x9.jpg`, type: 'image/jpeg', slot: 'hero' },
      { name: `${m.code}_THUMB_16x9.jpg`, key: `titles/${m.code}/artwork/${m.code}_THUMB_16x9.jpg`, type: 'image/jpeg', slot: 'thumbnail' },
      { name: `${m.code}_LOGO_bn.png`, key: `titles/${m.code}/artwork/${m.code}_LOGO_bn.png`, type: 'image/png', slot: 'logo' },
      { name: `${m.code}_LOGO_en.png`, key: `titles/${m.code}/artwork/${m.code}_LOGO_en.png`, type: 'image/png', slot: 'logo_en' },
    ];

    const uploadedUrls = {};
    for (const art of artFiles) {
      const fullPath = path.join(m.artDir, art.name);
      if (fs.existsSync(fullPath)) {
        uploadedUrls[art.slot] = await uploadFile(fullPath, art.key, art.type);
      }
    }

    // 2. Upload Trailer
    const trailerKey = `titles/${m.code}/trailer/${m.code}_TRL_bn.mp4`;
    const trailerUrl = await uploadFile(m.trailerFile, trailerKey, 'video/mp4');

    // 3. Upload Master Video
    const masterKey = `titles/${m.code}/video/${m.code}_MAIN_bn.mp4`;
    const masterUrl = await uploadFile(m.masterFile, masterKey, 'video/mp4');

    // 4. Ingest into Neon PostgreSQL
    const videoAsset = await prisma.videoAsset.create({
      data: {
        provider: 'r2',
        asset_key: masterKey,
        playback_url: masterUrl,
        duration_sec: m.durationSec,
        resolution: '1080p',
        status: 'ready',
      },
    });

    const posterUrl = uploadedUrls.poster || `${PUBLIC_URL}/${artFiles[0].key}`;
    const thumbUrl = uploadedUrls.thumbnail || `${PUBLIC_URL}/${artFiles[3].key}`;
    const heroUrl = uploadedUrls.hero || `${PUBLIC_URL}/${artFiles[2].key}`;

    const titleRecord = await prisma.title.upsert({
      where: { slug: m.slug },
      update: {
        original_title: m.titleBn,
        type: 'movie',
        release_year: m.year,
        runtime_min: m.runtimeMin,
        maturity_rating_id: m.rating,
        original_language_code: 'bn',
        status: 'published',
        video_asset_id: videoAsset.id,
        poster_artwork_url: posterUrl,
        thumbnail_artwork_url: thumbUrl,
        hero_artwork_url: heroUrl,
      },
      create: {
        slug: m.slug,
        original_title: m.titleBn,
        type: 'movie',
        release_year: m.year,
        runtime_min: m.runtimeMin,
        maturity_rating_id: m.rating,
        original_language_code: 'bn',
        status: 'published',
        video_asset_id: videoAsset.id,
        poster_artwork_url: posterUrl,
        thumbnail_artwork_url: thumbUrl,
        hero_artwork_url: heroUrl,
      },
    });

    // Localizations
    await prisma.titleLocalization.deleteMany({ where: { title_id: titleRecord.id } });
    await prisma.titleLocalization.createMany({
      data: [
        {
          title_id: titleRecord.id,
          language_code: 'en',
          title: m.titleEn,
          synopsis_short: m.shortSynopsisEn,
          synopsis_long: m.longSynopsisEn,
        },
        {
          title_id: titleRecord.id,
          language_code: 'bn',
          title: m.titleBn,
          synopsis_short: m.shortSynopsisBn,
          synopsis_long: m.shortSynopsisBn,
        },
      ],
    });

    // Attach Genres
    await attachGenres(titleRecord.id, m.genres);

    // Add to Homepage Rows
    const allRows = await prisma.homepageRow.findMany();
    for (const row of allRows) {
      const existing = await prisma.homepageRowItem.findFirst({
        where: { row_id: row.id, title_id: titleRecord.id },
      });
      if (!existing) {
        const count = await prisma.homepageRowItem.count({ where: { row_id: row.id } });
        await prisma.homepageRowItem.create({
          data: {
            row_id: row.id,
            title_id: titleRecord.id,
            sort_order: count + 1,
          },
        });
      }
    }

    // Update adminStore data
    adminStoreData.title_credits[titleRecord.id] = {
      cast: m.cast.map(c => ({ name: c, role: 'Actor' })),
      directors: [m.director],
      producers: [m.producer],
      writers: [m.writer],
      music: [m.musicDirector],
    };

    // Store artworks in adminStore
    const slots = [
      { slot: 'poster', url: posterUrl },
      { slot: 'landscape', url: uploadedUrls.landscape || heroUrl },
      { slot: 'hero', url: heroUrl },
      { slot: 'thumbnail', url: thumbUrl },
      { slot: 'logo', url: uploadedUrls.logo || `${PUBLIC_URL}/titles/${m.code}/artwork/${m.code}_LOGO_bn.png` },
      { slot: 'mobile_hero', url: posterUrl },
    ];
    for (const s of slots) {
      const existIdx = adminStoreData.artworks.findIndex(a => a.title_id === titleRecord.id && a.artwork_slot === s.slot);
      if (existIdx >= 0) {
        adminStoreData.artworks[existIdx].artwork_url = s.url;
      } else {
        adminStoreData.artworks.push({
          id: `art-${m.code}-${s.slot}`,
          title_id: titleRecord.id,
          artwork_slot: s.slot,
          artwork_url: s.url,
          status: 'active',
        });
      }
    }

    console.log(`✅ Ingested ${m.titleEn} (ID: ${titleRecord.id}) into Neon & adminStore`);
  }

  fs.writeFileSync(adminStorePath, JSON.stringify(adminStoreData, null, 2));
  console.log(`\n🎉 ALL 4 MOVIES UPLOADED TO R2 AND SYNCED WITH NEON DB!`);
}

main().catch(err => {
  console.error('\n❌ SCRIPT ERROR:', err);
  process.exit(1);
});
