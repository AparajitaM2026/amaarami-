import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();
const publicBaseUrl = 'https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev';

async function getOrCreateGenre(name, slug) {
  let g = await prisma.genre.findUnique({ where: { slug } });
  if (!g) {
    g = await prisma.genre.create({
      data: { name, slug }
    });
  }
  return g;
}

async function attachGenres(titleId, genrePairs) {
  for (const { name, slug } of genrePairs) {
    const genre = await getOrCreateGenre(name, slug);
    const existing = await prisma.titleGenre.findFirst({
      where: { title_id: titleId, genre_id: genre.id }
    });
    if (!existing) {
      await prisma.titleGenre.create({
        data: { title_id: titleId, genre_id: genre.id }
      });
    }
  }
}

async function main() {
  console.log('=== INGESTING 3 NEW BENGALI DELIVERABLES INTO NEON POSTGRESQL ===');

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

  // ==========================================
  // 1. BN-MOV-0005: ANUTAPTA
  // ==========================================
  const anutaptaSlug = 'anutapta';
  const anutaptaVideoUrl = `${publicBaseUrl}/titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4`;
  const anutaptaTrailerUrl = `${publicBaseUrl}/titles/BN-MOV-0005/trailer/BN-MOV-0005_TRL_bn.mp4`;
  const anutaptaPoster = `${publicBaseUrl}/titles/BN-MOV-0005/artwork/BN-MOV-0005_POSTER_2x3.jpg`;
  const anutaptaThumb = `${publicBaseUrl}/titles/BN-MOV-0005/artwork/BN-MOV-0005_THUMB_16x9.jpg`;
  const anutaptaHero = `${publicBaseUrl}/titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO_16x9.jpg`;
  const anutaptaLandscape = `${publicBaseUrl}/titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO-TITLED_16x9.jpg`;
  const anutaptaLogoBn = `${publicBaseUrl}/titles/BN-MOV-0005/artwork/BN-MOV-0005_LOGO_bn.png`;

  const anutaptaAsset = await prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: 'titles/BN-MOV-0005/video/BN-MOV-0005_MAIN_bn.mp4',
      playback_url: anutaptaVideoUrl,
      duration_sec: 1361,
      resolution: '1080p',
      status: 'ready',
    },
  });

  const anutaptaTitle = await prisma.title.upsert({
    where: { slug: anutaptaSlug },
    update: {
      original_title: 'অনুতপ্ত',
      type: 'movie',
      release_year: 2022,
      runtime_min: 23,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: anutaptaAsset.id,
      poster_artwork_url: anutaptaPoster,
      thumbnail_artwork_url: anutaptaThumb,
      hero_artwork_url: anutaptaHero,
    },
    create: {
      slug: anutaptaSlug,
      original_title: 'অনুতপ্ত',
      type: 'movie',
      release_year: 2022,
      runtime_min: 23,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: anutaptaAsset.id,
      poster_artwork_url: anutaptaPoster,
      thumbnail_artwork_url: anutaptaThumb,
      hero_artwork_url: anutaptaHero,
    },
  });

  await prisma.titleLocalization.deleteMany({ where: { title_id: anutaptaTitle.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: anutaptaTitle.id,
        language_code: 'bn',
        title: 'অনুতপ্ত',
        synopsis_short: 'বৃদ্ধ বাবা আর অসুস্থ মায়ের প্রতি এক ছেলের অবহেলা শেষে তাকে অনুতাপের মুখোমুখি দাঁড় করায়।',
        synopsis_long: 'এক গ্রামীণ পরিবারে বয়োবৃদ্ধ বাবা ও অসুস্থ মায়ের সেবা করতে গিয়ে একা হয়ে পড়েন বৃদ্ধ। ছেলে ও বৌমার স্বার্থপর আচরণ ও আর্থিক টানাপোড়েনে ভেঙে পড়ে পারিবারিক বন্ধন। ভুল বুঝতে পেরে ছেলের অনুশোচনা কি অতীত ফিরিয়ে আনতে পারবে?',
      },
      {
        title_id: anutaptaTitle.id,
        language_code: 'en',
        title: 'Anutapta',
        synopsis_short: "A son's neglect of his ageing father and ailing mother brings a reckoning of regret.",
        synopsis_long: 'In a Bengal village, an elderly man struggles to care for his bedridden wife while his son and daughter-in-law look away. As the family drifts apart over money and duty, the son is forced to face what he has done. A poignant drama about family, responsibility and remorse.',
      },
    ],
  });

  await attachGenres(anutaptaTitle.id, [
    { name: 'Drama', slug: 'drama' },
    { name: 'Family', slug: 'family' },
    { name: 'Social', slug: 'social' }
  ]);

  adminStoreData.title_credits[anutaptaTitle.id] = [
    { role: 'director', name: 'Ashis Roy' },
    { role: 'writer', name: 'Suparna Naskar' },
    { role: 'production', name: 'A.R. Films' },
    { role: 'cast', name: 'Dibyendu Sengupta, Puja Ghosh, Arup Bhattacharya, Suparna Naskar' },
  ];
  adminStoreData.title_timecodes[anutaptaTitle.id] = {
    intro_start_sec: 0,
    intro_end_sec: 51,
    credits_start_sec: 1300,
  };

  // Artwork slots for Anutapta in adminStore
  adminStoreData.artworks = adminStoreData.artworks.filter(a => a.owner_id !== anutaptaTitle.id);
  adminStoreData.artworks.push(
    { id: 'art_anu_poster', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'poster', language_code: '', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_POSTER_2x3.jpg', image_url: anutaptaPoster, width: 2000, height: 3000, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_anu_landscape', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'landscape', language_code: '', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO-TITLED_16x9.jpg', image_url: anutaptaLandscape, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_anu_hero', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'hero', language_code: '', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_HERO_16x9.jpg', image_url: anutaptaHero, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_anu_mobile', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'mobile_hero', language_code: '', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_POSTER_2x3.jpg', image_url: anutaptaPoster, width: 2000, height: 3000, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_anu_logo', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'logo', language_code: 'bn', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_LOGO_bn.png', image_url: anutaptaLogoBn, width: 1200, height: 600, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_anu_thumb', owner_type: 'title', owner_id: anutaptaTitle.id, artwork_type: 'thumbnail', language_code: '', image_key: 'titles/BN-MOV-0005/artwork/BN-MOV-0005_THUMB_16x9.jpg', image_url: anutaptaThumb, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
  );

  // ==========================================
  // 2. BN-MOV-0003: ALOKKHI
  // ==========================================
  const alokkhiSlug = 'alokkhi';
  const alokkhiVideoUrl = `${publicBaseUrl}/titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4`;
  const alokkhiTrailerUrl = `${publicBaseUrl}/titles/BN-MOV-0003/trailer/BN-MOV-0003_TRL_bn.mp4`;
  const alokkhiPoster = `${publicBaseUrl}/titles/BN-MOV-0003/artwork/BN-MOV-0003_POSTER_2x3.jpg`;
  const alokkhiHero = `${publicBaseUrl}/titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg`;
  const alokkhiLandscape = `${publicBaseUrl}/titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg`;
  const alokkhiThumb = `${publicBaseUrl}/titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg`;
  const alokkhiLogo = `${publicBaseUrl}/titles/BN-MOV-0003/artwork/Alokkhi_Poster.jpg`;

  const alokkhiAsset = await prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: 'titles/BN-MOV-0003/video/BN-MOV-0003_MAIN_bn.mp4',
      playback_url: alokkhiVideoUrl,
      duration_sec: 2226,
      resolution: '1080p',
      status: 'ready',
    },
  });

  const alokkhiTitle = await prisma.title.upsert({
    where: { slug: alokkhiSlug },
    update: {
      original_title: 'অলক্ষ্মী',
      type: 'movie',
      release_year: 2024,
      runtime_min: 37,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: alokkhiAsset.id,
      poster_artwork_url: alokkhiPoster,
      thumbnail_artwork_url: alokkhiThumb,
      hero_artwork_url: alokkhiHero,
    },
    create: {
      slug: alokkhiSlug,
      original_title: 'অলক্ষ্মী',
      type: 'movie',
      release_year: 2024,
      runtime_min: 37,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: alokkhiAsset.id,
      poster_artwork_url: alokkhiPoster,
      thumbnail_artwork_url: alokkhiThumb,
      hero_artwork_url: alokkhiHero,
    },
  });

  await prisma.titleLocalization.deleteMany({ where: { title_id: alokkhiTitle.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: alokkhiTitle.id,
        language_code: 'bn',
        title: 'অলক্ষ্মী',
        synopsis_short: 'গ্রামীণ বাংলার এক সংবেদনশীল তরুণীর সংগ্রাম ও আত্মসম্মানের গল্প।',
        synopsis_long: 'গ্রামীণ প্রেক্ষাপটে এক বলিষ্ঠ মেয়ের গল্প, যে জীবনের নানা প্রতিকূলতা আর সমাজের সংকীর্ণতার মাঝেও মাথা উঁচু করে বাঁচার স্বপ্ন দেখে। পরিবার ও সামাজিক রীতির বেড়াজাল পেরিয়ে আলোর সন্ধানে তার পথচলা।',
      },
      {
        title_id: alokkhiTitle.id,
        language_code: 'en',
        title: 'Alokkhi',
        synopsis_short: 'Story of a resilient young woman navigating destiny, family and tradition in rural Bengal.',
        synopsis_long: 'Alokkhi is a poignant tale of struggle and endurance. Set against the backdrop of rural Bengal, the story traces the life of a determined girl who refuses to bow to rigid societal and family pressures, seeking light, resilience and dignity on her own terms.',
      },
    ],
  });

  await attachGenres(alokkhiTitle.id, [
    { name: 'Drama', slug: 'drama' },
    { name: 'Family', slug: 'family' },
    { name: 'Social', slug: 'social' }
  ]);

  adminStoreData.title_credits[alokkhiTitle.id] = [
    { role: 'director', name: 'Mithun Singha' },
    { role: 'producer', name: 'AARI Films' },
    { role: 'cast', name: 'Amit Kumar, Sarama Jana' },
  ];
  adminStoreData.title_timecodes[alokkhiTitle.id] = {
    intro_start_sec: 0,
    intro_end_sec: 60,
    credits_start_sec: 2160,
  };

  // Artwork slots for Alokkhi in adminStore
  adminStoreData.artworks = adminStoreData.artworks.filter(a => a.owner_id !== alokkhiTitle.id);
  adminStoreData.artworks.push(
    { id: 'art_alo_pos', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'poster', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_POSTER_2x3.jpg', image_url: alokkhiPoster, width: 1033, height: 1500, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_alo_land', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'landscape', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg', image_url: alokkhiLandscape, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_alo_hr', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'hero', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg', image_url: alokkhiHero, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_alo_mob', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'mobile_hero', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_POSTER_2x3.jpg', image_url: alokkhiPoster, width: 1033, height: 1500, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_alo_lg', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'logo', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/Alokkhi_Poster.jpg', image_url: alokkhiLogo, width: 1000, height: 600, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_alo_th', owner_type: 'title', owner_id: alokkhiTitle.id, artwork_type: 'thumbnail', language_code: '', image_key: 'titles/BN-MOV-0003/artwork/BN-MOV-0003_HERO_16x9.jpg', image_url: alokkhiThumb, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
  );

  // ==========================================
  // 3. BN-MOV-0004: ALPO PREMER GALPO
  // ==========================================
  const alpoSlug = 'alpo-premer-galpo';
  const alpoVideoUrl = `${publicBaseUrl}/titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4`;
  const alpoTrailerUrl = `${publicBaseUrl}/titles/BN-MOV-0004/trailer/BN-MOV-0004_TRL_bn.mp4`;
  const alpoPoster = `${publicBaseUrl}/titles/BN-MOV-0004/artwork/BN-MOV-0004_POSTER_2x3.jpg`;
  const alpoHero = `${publicBaseUrl}/titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO_16x9.jpg`;
  const alpoLandscape = `${publicBaseUrl}/titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO-TITLED_16x9.jpg`;
  const alpoThumb = `${publicBaseUrl}/titles/BN-MOV-0004/artwork/BN-MOV-0004_THUMB_16x9.jpg`;
  const alpoLogoBn = `${publicBaseUrl}/titles/BN-MOV-0004/artwork/BN-MOV-0004_LOGO_bn.png`;

  const alpoAsset = await prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: 'titles/BN-MOV-0004/video/BN-MOV-0004_MAIN_bn.mp4',
      playback_url: alpoVideoUrl,
      duration_sec: 1442,
      resolution: '1080p',
      status: 'ready',
    },
  });

  const alpoTitle = await prisma.title.upsert({
    where: { slug: alpoSlug },
    update: {
      original_title: 'অল্প প্রেমের গল্প',
      type: 'movie',
      release_year: 2024,
      runtime_min: 24,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: alpoAsset.id,
      poster_artwork_url: alpoPoster,
      thumbnail_artwork_url: alpoThumb,
      hero_artwork_url: alpoHero,
    },
    create: {
      slug: alpoSlug,
      original_title: 'অল্প প্রেমের গল্প',
      type: 'movie',
      release_year: 2024,
      runtime_min: 24,
      maturity_rating_id: 'U/A 13+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: alpoAsset.id,
      poster_artwork_url: alpoPoster,
      thumbnail_artwork_url: alpoThumb,
      hero_artwork_url: alpoHero,
    },
  });

  await prisma.titleLocalization.deleteMany({ where: { title_id: alpoTitle.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: alpoTitle.id,
        language_code: 'bn',
        title: 'অল্প প্রেমের গল্প',
        synopsis_short: 'বাংলার এক ছোট শহরে এক যুবকের নিঃশব্দ প্রেম পরিবার, বন্ধু আর চারপাশের মানুষের চাপে পরীক্ষার মুখে পড়ে।',
        synopsis_long: 'মফস্বল বাংলার এক তরুণ বন্ধুর আড্ডার মাঝে খুঁজে পায় ভালোবাসার নরম পরশ। কিন্তু পরিবারের আশা-আকাঙ্ক্ষা আর সামাজিক বাস্তবতার টানাপোড়েনে তাদের এই স্নিগ্ধ প্রেমের পরিণতি কোন দিকে মোড় নেবে?',
      },
      {
        title_id: alpoTitle.id,
        language_code: 'en',
        title: 'Alpo Premer Galpo',
        synopsis_short: "A young man's quiet love story in a small Bengal town is tested by family, friends and the people around him.",
        synopsis_long: 'In a small town in Bengal, a young man spends his evenings with friends while his home life is full of family pressures. When his feelings for a young woman grow, both of them must face what their families and neighbours expect of them. A short, gentle Bengali love story about small loves and big choices.',
      },
    ],
  });

  await attachGenres(alpoTitle.id, [
    { name: 'Romance', slug: 'romance' },
    { name: 'Drama', slug: 'drama' },
    { name: 'Family', slug: 'family' }
  ]);

  adminStoreData.title_credits[alpoTitle.id] = [
    { role: 'director', name: 'Amitabh Banerjee' },
    { role: 'producer', name: 'Pradip Das' },
    { role: 'writer', name: 'Prasen' },
    { role: 'music', name: 'Shubhashis Baban Dutta' },
    { role: 'production', name: 'P.P. Productions' },
    { role: 'cast', name: 'Kamalesh Roy, Shampa Haldar, Nishith Rajak, Pradip Das, Susmita Das, Shubhadip Pal, Shikha Jha' },
  ];
  adminStoreData.title_timecodes[alpoTitle.id] = {
    intro_start_sec: 10,
    intro_end_sec: 52,
    credits_start_sec: 1388,
  };

  // Artwork slots for Alpo Premer Galpo in adminStore
  adminStoreData.artworks = adminStoreData.artworks.filter(a => a.owner_id !== alpoTitle.id);
  adminStoreData.artworks.push(
    { id: 'art_apg_pos', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'poster', language_code: '', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_POSTER_2x3.jpg', image_url: alpoPoster, width: 2000, height: 3000, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_apg_land', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'landscape', language_code: '', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO-TITLED_16x9.jpg', image_url: alpoLandscape, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_apg_hr', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'hero', language_code: '', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_HERO_16x9.jpg', image_url: alpoHero, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_apg_mob', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'mobile_hero', language_code: '', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_POSTER_2x3.jpg', image_url: alpoPoster, width: 2000, height: 3000, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_apg_lg', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'logo', language_code: 'bn', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_LOGO_bn.png', image_url: alpoLogoBn, width: 1200, height: 600, is_primary: true, created_at: new Date().toISOString() },
    { id: 'art_apg_th', owner_type: 'title', owner_id: alpoTitle.id, artwork_type: 'thumbnail', language_code: '', image_key: 'titles/BN-MOV-0004/artwork/BN-MOV-0004_THUMB_16x9.jpg', image_url: alpoThumb, width: 1920, height: 1080, is_primary: true, created_at: new Date().toISOString() },
  );

  fs.writeFileSync(adminStorePath, JSON.stringify(adminStoreData, null, 2));

  console.log(`\n🎉 ALL 3 NEW TITLES INGESTED AND PUBLISHED IN DATABASE & ADMIN STORE!`);
  console.log(`1. ANUTAPTA (${anutaptaTitle.id}) -> Slug: ${anutaptaSlug}`);
  console.log(`2. ALOKKHI (${alokkhiTitle.id}) -> Slug: ${alokkhiSlug}`);
  console.log(`3. ALPO PREMER GALPO (${alpoTitle.id}) -> Slug: ${alpoSlug}`);
}

main().catch(err => {
  console.error('FAILED INGESTION:', err);
}).finally(async () => {
  await prisma.$disconnect();
});
