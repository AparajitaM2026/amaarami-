import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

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
const PUBLIC_URL = (process.env.R2_PUBLIC_URL || 'https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev').replace(/\/$/, '');

function parseDurationSec(val, fallback = 900) {
  if (typeof val === 'number' && !Number.isNaN(val)) {
    return val > 0 && val < 1 ? Math.round(val * 86400) : Math.round(val);
  }
  if (typeof val === 'string' && val.includes(':')) {
    const parts = val.trim().split(':').map(Number);
    if (parts.length === 3) return (parts[0] * 3600) + (parts[1] * 60) + parts[2];
    if (parts.length === 2) return (parts[0] * 60) + parts[1];
  }
  return fallback;
}

function makeSlug(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function fileExistsInR2(r2Key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: r2Key }));
    return true;
  } catch {
    return false;
  }
}

async function uploadFile(localPath, r2Key, contentType) {
  if (!localPath || !fs.existsSync(localPath)) {
    return null;
  }

  const stat = fs.statSync(localPath);
  const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);

  if (await fileExistsInR2(r2Key)) {
    console.log(`⏩ [Skip R2] ${r2Key} (${sizeMB} MB)`);
    return `${PUBLIC_URL}/${r2Key}`;
  }

  console.log(`⬆️  [Upload] ${r2Key} (${sizeMB} MB)...`);
  const stream = fs.createReadStream(localPath);
  const uploader = new Upload({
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

  await uploader.done();
  console.log(`✅ [Done R2] ${r2Key}`);
  return `${PUBLIC_URL}/${r2Key}`;
}

async function ensureVideoAsset(assetKey, playbackUrl, durationSec, resolution = '720p') {
  if (!playbackUrl) return null;
  const existing = await prisma.videoAsset.findFirst({ where: { playback_url: playbackUrl } });
  if (existing) return existing;
  return prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: assetKey,
      playback_url: playbackUrl,
      duration_sec: durationSec,
      resolution,
      status: 'ready',
    },
  });
}

async function attachGenres(titleId, genreNames) {
  for (const rawName of genreNames) {
    const name = String(rawName || '').trim();
    if (!name) continue;
    const slug = makeSlug(name);
    if (!slug) continue;
    let genre = await prisma.genre.findUnique({ where: { slug } });
    if (!genre) {
      genre = await prisma.genre.create({ data: { name, slug } });
    }
    const existing = await prisma.titleGenre.findFirst({
      where: { title_id: titleId, genre_id: genre.id },
    });
    if (!existing) {
      await prisma.titleGenre.create({ data: { title_id: titleId, genre_id: genre.id } });
    }
  }
}

async function addToHomepageRows(titleId) {
  const allRows = await prisma.homepageRow.findMany();
  for (const row of allRows) {
    if (row.row_type === 'shorts') continue;
    const existing = await prisma.homepageRowItem.findFirst({
      where: { row_id: row.id, title_id: titleId },
    });
    if (!existing) {
      const count = await prisma.homepageRowItem.count({ where: { row_id: row.id } });
      await prisma.homepageRowItem.create({
        data: { row_id: row.id, title_id: titleId, sort_order: count + 1 },
      });
    }
  }
}

function updateAdminStoreArtAndCredits(adminStoreData, code, titleId, urls, credits) {
  adminStoreData.title_credits[titleId] = {
    cast: (credits.cast || []).map((c) => ({ name: c, role: 'Actor' })),
    directors: credits.director ? [credits.director] : [],
    producers: credits.producer ? [credits.producer] : [],
    writers: credits.writer ? [credits.writer] : [],
    music: credits.musicDirector ? [credits.musicDirector] : [],
  };

  const slots = [
    { slot: 'poster', url: urls.poster },
    { slot: 'landscape', url: urls.landscape || urls.hero },
    { slot: 'hero', url: urls.hero },
    { slot: 'thumbnail', url: urls.thumbnail || urls.hero },
    { slot: 'logo', url: urls.logo },
    { slot: 'mobile_hero', url: urls.poster },
  ].filter((s) => Boolean(s.url));

  for (const s of slots) {
    const idx = adminStoreData.artworks.findIndex(
      (a) => a.title_id === titleId && a.artwork_slot === s.slot
    );
    if (idx >= 0) {
      adminStoreData.artworks[idx].artwork_url = s.url;
    } else {
      adminStoreData.artworks.push({
        id: `art-${code}-${s.slot}`,
        title_id: titleId,
        artwork_slot: s.slot,
        artwork_url: s.url,
        status: 'active',
      });
    }
  }
}

async function uploadArtworkSet(artDir, code) {
  const map = [
    { slot: 'poster', file: `${code}_POSTER_2x3.jpg`, type: 'image/jpeg' },
    { slot: 'landscape', file: `${code}_HERO-TITLED_16x9.jpg`, type: 'image/jpeg' },
    { slot: 'hero', file: `${code}_HERO_16x9.jpg`, type: 'image/jpeg' },
    { slot: 'thumbnail', file: `${code}_THUMB_16x9.jpg`, type: 'image/jpeg' },
    { slot: 'logo', file: `${code}_LOGO_bn.png`, type: 'image/png' },
    { slot: 'logo_en', file: `${code}_LOGO_en.png`, type: 'image/png' },
  ];

  const urls = {};
  for (const item of map) {
    const local = path.join(artDir, item.file);
    if (fs.existsSync(local)) {
      const key = `titles/${code}/artwork/${item.file}`;
      urls[item.slot] = await uploadFile(local, key, item.type);
    }
  }
  return urls;
}

async function ingestMovies(adminStoreData) {
  const root = 'E:/Movies/Bengali Short Film';
  const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());

  console.log(`\n🎬 === INGESTING ${dirs.length} BENGALI MOVIES ===`);

  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i];
    const dirPath = path.join(root, d.name);
    const delivRoot = path.join(dirPath, 'deliverables');
    const codeDirName = fs.existsSync(delivRoot) ? fs.readdirSync(delivRoot)[0] : null;
    if (!codeDirName) continue;

    const codeDir = path.join(delivRoot, codeDirName);
    const xlsxName = fs.readdirSync(codeDir).find((f) => f.endsWith('.xlsx'));
    const wb = XLSX.readFile(path.join(codeDir, xlsxName));
    const row = XLSX.utils.sheet_to_json(wb.Sheets['Movies'], { header: 1 })[1] || [];

    const code = String(row[0] || codeDirName.split('_')[0]).trim();
    const titleBn = String(row[1] || d.name).trim();
    const titleEn = String(row[2] || d.name).trim();
    const year = Number(row[4]) || 2022;
    const durationSec = parseDurationSec(row[5], 900);
    const runtimeMin = Math.max(1, Math.round(durationSec / 60));
    const primaryGenre = String(row[6] || 'Drama').trim();
    const secondaryGenres = String(row[7] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const rating = String(row[8] || 'U/A 7+').trim();
    const shortSynopsisEn = String(row[10] || `${titleEn} — Bengali film on AmaarAmi.`).trim();
    const longSynopsisEn = String(row[11] || shortSynopsisEn).trim();
    const shortSynopsisBn = String(row[12] || shortSynopsisEn).trim();
    const cast = String(row[18] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const director = String(row[19] || '').trim();
    const producer = String(row[20] || '').trim();
    const writer = String(row[21] || '').trim();
    const musicDirector = String(row[22] || '').trim();
    const resolution = String(row[24] || '').includes('1080') ? '1080p' : '720p';

    const slug = makeSlug(titleEn);
    console.log(`\n[${i + 1}/${dirs.length}] Processing ${code}: ${titleEn} (${slug})`);

    // 1. Artworks
    const artDir = path.join(codeDir, '02_Artwork');
    const urls = await uploadArtworkSet(artDir, code);

    // 2. Trailer (optional)
    const trlLocal = path.join(codeDir, '01_Video', `${code}_TRL_bn.mp4`);
    let trailerAsset = null;
    if (fs.existsSync(trlLocal)) {
      const trlKey = `titles/${code}/trailer/${code}_TRL_bn.mp4`;
      const trlUrl = await uploadFile(trlLocal, trlKey, 'video/mp4');
      trailerAsset = await ensureVideoAsset(trlKey, trlUrl, 60, resolution);
    }

    // 3. Master Video
    const topMp4s = fs.readdirSync(dirPath).filter((f) => f.toLowerCase().endsWith('.mp4'));
    if (topMp4s.length === 0) {
      console.error(`❌ No master mp4 found in ${dirPath}`);
      continue;
    }
    const masterLocal = path.join(dirPath, topMp4s[0]);
    const masterKey = `titles/${code}/video/${code}_MAIN_bn.mp4`;
    const masterUrl = await uploadFile(masterLocal, masterKey, 'video/mp4');
    const mainAsset = await ensureVideoAsset(masterKey, masterUrl, durationSec, resolution);

    // 4. Upsert Title
    const titleRecord = await prisma.title.upsert({
      where: { slug },
      update: {
        original_title: titleBn,
        type: 'movie',
        release_year: year,
        runtime_min: runtimeMin,
        maturity_rating_id: rating,
        original_language_code: 'bn',
        status: 'published',
        video_asset_id: mainAsset.id,
        trailer_asset_id: trailerAsset?.id || null,
        poster_artwork_url: urls.poster || '',
        thumbnail_artwork_url: urls.thumbnail || urls.hero || '',
        hero_artwork_url: urls.hero || urls.landscape || '',
      },
      create: {
        slug,
        original_title: titleBn,
        type: 'movie',
        release_year: year,
        runtime_min: runtimeMin,
        maturity_rating_id: rating,
        original_language_code: 'bn',
        status: 'published',
        video_asset_id: mainAsset.id,
        trailer_asset_id: trailerAsset?.id || null,
        poster_artwork_url: urls.poster || '',
        thumbnail_artwork_url: urls.thumbnail || urls.hero || '',
        hero_artwork_url: urls.hero || urls.landscape || '',
      },
    });

    await prisma.titleLocalization.deleteMany({ where: { title_id: titleRecord.id } });
    await prisma.titleLocalization.createMany({
      data: [
        {
          title_id: titleRecord.id,
          language_code: 'en',
          title: titleEn,
          synopsis_short: shortSynopsisEn,
          synopsis_long: longSynopsisEn,
        },
        {
          title_id: titleRecord.id,
          language_code: 'bn',
          title: titleBn,
          synopsis_short: shortSynopsisBn,
          synopsis_long: shortSynopsisBn,
        },
      ],
    });

    await attachGenres(titleRecord.id, [primaryGenre, ...secondaryGenres]);
    await addToHomepageRows(titleRecord.id);
    updateAdminStoreArtAndCredits(adminStoreData, code, titleRecord.id, urls, {
      cast,
      director,
      producer,
      writer,
      musicDirector,
    });

    console.log(`✅ Movie live in DB: ${titleEn} (${titleRecord.id})`);
  }
}

async function ingestJanuWebSeries(adminStoreData) {
  console.log(`\n📺 === INGESTING JANU WEBSERIES (BN-SER-0001) ===`);
  const codeDir = 'E:/Movies/Janu - webseries/deliverables/BN-SER-0001_Janu';
  const wb = XLSX.readFile(path.join(codeDir, 'Bengali_Content_Metadata_Sheet_BN-SER-0001.xlsx'));
  const sRow = XLSX.utils.sheet_to_json(wb.Sheets['Series'], { header: 1 })[1] || [];
  const epRows = XLSX.utils.sheet_to_json(wb.Sheets['Episodes'], { header: 1 }).slice(1).filter((r) => r && r[0]);

  const code = 'BN-SER-0001';
  const titleBn = String(sRow[1] || 'জানু').trim();
  const titleEn = String(sRow[2] || 'Janu').trim();
  const year = Number(sRow[4]) || 2022;
  const primaryGenre = String(sRow[5] || 'Romance').trim();
  const secondaryGenres = String(sRow[6] || 'Drama, Thriller')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const rating = String(sRow[7] || 'U/A 13+').trim();
  const shortSynopsisEn = String(sRow[9] || 'A village love story threatened by local gangsters.').trim();
  const longSynopsisEn = String(sRow[10] || shortSynopsisEn).trim();
  const shortSynopsisBn = String(sRow[11] || shortSynopsisEn).trim();
  const longSynopsisBn = String(sRow[12] || shortSynopsisBn).trim();
  const cast = String(sRow[17] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const director = String(sRow[18] || 'Tanmoy Mondal').trim();

  const artDir = path.join(codeDir, '02_Artwork');
  const urls = await uploadArtworkSet(artDir, code);

  // Series trailer
  const trlLocal = path.join(codeDir, '01_Video', 'Trailer.mp4');
  let trailerAsset = null;
  if (fs.existsSync(trlLocal)) {
    const trlKey = `titles/${code}/trailer/${code}_TRL_bn.mp4`;
    const trlUrl = await uploadFile(trlLocal, trlKey, 'video/mp4');
    trailerAsset = await ensureVideoAsset(trlKey, trlUrl, 60, '1080p');
  }

  // Upsert Series Title
  const seriesRecord = await prisma.title.upsert({
    where: { slug: 'janu' },
    update: {
      original_title: titleBn,
      type: 'series',
      release_year: year,
      maturity_rating_id: rating,
      original_language_code: 'bn',
      status: 'published',
      trailer_asset_id: trailerAsset?.id || null,
      poster_artwork_url: urls.poster || '',
      thumbnail_artwork_url: urls.thumbnail || urls.hero || '',
      hero_artwork_url: urls.hero || urls.landscape || '',
    },
    create: {
      slug: 'janu',
      original_title: titleBn,
      type: 'series',
      release_year: year,
      maturity_rating_id: rating,
      original_language_code: 'bn',
      status: 'published',
      trailer_asset_id: trailerAsset?.id || null,
      poster_artwork_url: urls.poster || '',
      thumbnail_artwork_url: urls.thumbnail || urls.hero || '',
      hero_artwork_url: urls.hero || urls.landscape || '',
    },
  });

  await prisma.titleLocalization.deleteMany({ where: { title_id: seriesRecord.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: seriesRecord.id,
        language_code: 'en',
        title: titleEn,
        synopsis_short: shortSynopsisEn,
        synopsis_long: longSynopsisEn,
      },
      {
        title_id: seriesRecord.id,
        language_code: 'bn',
        title: titleBn,
        synopsis_short: shortSynopsisBn,
        synopsis_long: longSynopsisBn,
      },
    ],
  });

  await attachGenres(seriesRecord.id, [primaryGenre, ...secondaryGenres]);
  await addToHomepageRows(seriesRecord.id);
  updateAdminStoreArtAndCredits(adminStoreData, code, seriesRecord.id, urls, { cast, director });

  // Season 1
  const season = await prisma.season.upsert({
    where: { title_id_season_number: { title_id: seriesRecord.id, season_number: 1 } },
    update: {
      title: 'Season 1',
      synopsis: String(epRows[0]?.[11] || shortSynopsisEn),
      status: 'published',
    },
    create: {
      title_id: seriesRecord.id,
      season_number: 1,
      title: 'Season 1',
      synopsis: String(epRows[0]?.[11] || shortSynopsisEn),
      status: 'published',
    },
  });

  // Episodes 1-3
  for (let i = 0; i < epRows.length; i++) {
    const er = epRows[i];
    const epNum = Number(er[3]) || (i + 1);
    const epCode = String(er[0] || `${code}-S01E0${epNum}`).trim();
    const epTitleEn = String(er[5] || `Episode ${epNum}`).trim();
    const epDurationSec = parseDurationSec(er[7], 1800);
    const epSynopsis = String(er[8] || '').trim();
    const epThumbFile = String(er[19] || `${epCode}_EPTHUMB_16x9.jpg`).trim();

    const epVideoLocal = path.join(codeDir, '01_Video', `Janu_EP-${epNum}.mp4`);
    const epVideoKey = `titles/${code}/episodes/${epCode}_MAIN_bn.mp4`;
    const epVideoUrl = await uploadFile(epVideoLocal, epVideoKey, 'video/mp4');
    const epAsset = await ensureVideoAsset(epVideoKey, epVideoUrl, epDurationSec, '1080p');

    const epThumbLocal = path.join(artDir, epThumbFile);
    const epThumbKey = `titles/${code}/artwork/${epThumbFile}`;
    const epThumbUrl = await uploadFile(epThumbLocal, epThumbKey, 'image/jpeg');

    await prisma.episode.upsert({
      where: { season_id_episode_number: { season_id: season.id, episode_number: epNum } },
      update: {
        title: epTitleEn,
        synopsis: epSynopsis,
        runtime_min: Math.max(1, Math.round(epDurationSec / 60)),
        video_asset_id: epAsset?.id || null,
        thumbnail_url: epThumbUrl || urls.thumbnail || '',
        status: 'published',
      },
      create: {
        season_id: season.id,
        episode_number: epNum,
        title: epTitleEn,
        synopsis: epSynopsis,
        runtime_min: Math.max(1, Math.round(epDurationSec / 60)),
        video_asset_id: epAsset?.id || null,
        thumbnail_url: epThumbUrl || urls.thumbnail || '',
        status: 'published',
      },
    });
    console.log(`✅ Episode ${epNum} live: ${epTitleEn}`);
  }
}

async function main() {
  const adminStorePath = 'D:/projects/binodanplus/server/data/admin_store.json';
  const adminStoreData = JSON.parse(fs.readFileSync(adminStorePath, 'utf8'));
  adminStoreData.title_credits = adminStoreData.title_credits || {};
  adminStoreData.artworks = adminStoreData.artworks || [];

  await ingestMovies(adminStoreData);
  await ingestJanuWebSeries(adminStoreData);

  fs.writeFileSync(adminStorePath, JSON.stringify(adminStoreData, null, 2));
  console.log('\n🎉 ALL 23 BENGALI MOVIES + JANU WEBSERIES UPLOADED TO CLOUDFLARE R2 & LIVE ON AMAARAMI!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  process.exit(1);
});
