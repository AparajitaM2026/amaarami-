import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('=== INGESTING REAL BENGALI TITLES INTO NEON POSTGRESQL ===');
  
  const publicBaseUrl = 'https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev';

  // 1. Title: ABAK BIYE (BN-MOV-0001)
  const abakSlug = 'abak-biye';
  const abakVideoUrl = `${publicBaseUrl}/titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4`;
  const abakTrailerUrl = `${publicBaseUrl}/titles/BN-MOV-0001/trailer/BN-MOV-0001_TRL_bn.mp4`;
  const abakPoster = `${publicBaseUrl}/titles/BN-MOV-0001/artwork/BN-MOV-0001_POSTER_2x3.jpg`;
  const abakThumb = `${publicBaseUrl}/titles/BN-MOV-0001/artwork/BN-MOV-0001_THUMB_16x9.jpg`;
  const abakHero = `${publicBaseUrl}/titles/BN-MOV-0001/artwork/BN-MOV-0001_HERO_16x9.jpg`;

  // Upsert Video Asset for Abak Biye
  const abakVideoAsset = await prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: 'titles/BN-MOV-0001/video/BN-MOV-0001_MAIN_bn.mp4',
      playback_url: abakVideoUrl,
      duration_sec: 7115, // 01:58:35
      resolution: '1080p',
      status: 'ready',
    },
  });

  // Upsert Title Abak Biye
  const abakTitle = await prisma.title.upsert({
    where: { slug: abakSlug },
    update: {
      original_title: 'অবাক বিয়ে',
      type: 'movie',
      release_year: 2022,
      runtime_min: 119,
      maturity_rating_id: 'U/A 7+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: abakVideoAsset.id,
      poster_artwork_url: abakPoster,
      thumbnail_artwork_url: abakThumb,
      hero_artwork_url: abakHero,
    },
    create: {
      slug: abakSlug,
      original_title: 'অবাক বিয়ে',
      type: 'movie',
      release_year: 2022,
      runtime_min: 119,
      maturity_rating_id: 'U/A 7+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: abakVideoAsset.id,
      poster_artwork_url: abakPoster,
      thumbnail_artwork_url: abakThumb,
      hero_artwork_url: abakHero,
    },
  });

  // Localizations for Abak Biye
  await prisma.titleLocalization.deleteMany({ where: { title_id: abakTitle.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: abakTitle.id,
        language_code: 'bn',
        title: 'অবাক বিয়ে',
        synopsis_short: 'এক তরুণ যুগলের বিয়ের পরিকল্পনা আত্মীয়, বন্ধু আর ভুল বোঝাবুঝির জেরে মজার বিশৃঙ্খলায় পরিণত হয়।',
        synopsis_long: 'Set between a coastal Bengal village and small-town homes, Abak Biye follows a young man and the woman he loves as their road to marriage turns into a series of comic mix-ups.',
      },
      {
        title_id: abakTitle.id,
        language_code: 'en',
        title: 'Abak Biye',
        synopsis_short: "A young couple's wedding plans spiral into comic chaos as meddling relatives, friends and misunderstandings keep getting in the way.",
        synopsis_long: "Set between a coastal Bengal village and small-town homes, Abak Biye follows a young man and the woman he loves as their road to marriage turns into a series of comic mix-ups. Elders with their own ideas, scheming friends and a string of misunderstandings test the couple at every step, until the wedding itself becomes the biggest surprise of all.",
      },
    ],
  });

  // 2. Title: ALO (BN-MOV-0002)
  const aloSlug = 'alo';
  const aloVideoUrl = `${publicBaseUrl}/titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4`;
  const aloTrailerUrl = `${publicBaseUrl}/titles/BN-MOV-0002/trailer/BN-MOV-0002_TRL_bn.mp4`;
  const aloPoster = `${publicBaseUrl}/titles/BN-MOV-0002/artwork/BN-MOV-0002_POSTER_2x3.jpg`;
  const aloThumb = `${publicBaseUrl}/titles/BN-MOV-0002/artwork/BN-MOV-0002_THUMB_16x9.jpg`;
  const aloHero = `${publicBaseUrl}/titles/BN-MOV-0002/artwork/BN-MOV-0002_HERO_16x9.jpg`;

  // Upsert Video Asset for Alo
  const aloVideoAsset = await prisma.videoAsset.create({
    data: {
      provider: 'r2',
      asset_key: 'titles/BN-MOV-0002/video/BN-MOV-0002_MAIN_bn.mp4',
      playback_url: aloVideoUrl,
      duration_sec: 1278, // 00:21:18
      resolution: '4K',
      status: 'ready',
    },
  });

  // Upsert Title Alo
  const aloTitle = await prisma.title.upsert({
    where: { slug: aloSlug },
    update: {
      original_title: 'আলো',
      type: 'movie',
      release_year: 2025,
      runtime_min: 21,
      maturity_rating_id: 'U/A 7+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: aloVideoAsset.id,
      poster_artwork_url: aloPoster,
      thumbnail_artwork_url: aloThumb,
      hero_artwork_url: aloHero,
    },
    create: {
      slug: aloSlug,
      original_title: 'আলো',
      type: 'movie',
      release_year: 2025,
      runtime_min: 21,
      maturity_rating_id: 'U/A 7+',
      original_language_code: 'bn',
      status: 'published',
      video_asset_id: aloVideoAsset.id,
      poster_artwork_url: aloPoster,
      thumbnail_artwork_url: aloThumb,
      hero_artwork_url: aloHero,
    },
  });

  // Localizations for Alo
  await prisma.titleLocalization.deleteMany({ where: { title_id: aloTitle.id } });
  await prisma.titleLocalization.createMany({
    data: [
      {
        title_id: aloTitle.id,
        language_code: 'bn',
        title: 'আলো',
        synopsis_short: 'বিদ্যুৎহীন এক গ্রামে চায়ের দোকান চালানো এক বিধবা মা মেয়ে পাখিকে স্কুলে পড়াতে চান; পাখি রোজ রাতে হ্যারিকেনের আলোয় পড়ে।',
        synopsis_long: "গ্রামবাংলার এক শান্ত গ্রামে রাস্তার ধারে ছোট্ট একটি চায়ের দোকান চালিয়ে মেয়ে পাখিকে মানুষ করছেন এক বিধবা মা। পাখির বাবা মারা যাওয়ার পর থেকে তাদের ঘরে বিদ্যুৎ নেই, তাই মেধাবী ও কৌতূহলী পাখি প্রতি রাতে হ্যারিকেনের আলোয় পড়াশোনা করে।",
      },
      {
        title_id: aloTitle.id,
        language_code: 'en',
        title: 'Alo',
        synopsis_short: 'In a Bengal village without electricity, a widowed tea-stall owner dreams of schooling her daughter Pakhi, who studies each night by lantern light.',
        synopsis_long: "In a quiet village in rural Bengal, a widowed mother runs a small roadside tea stall to raise her daughter Pakhi. Since Pakhi's father passed away, their home has had no electricity, and the bright, curious girl studies every night by the glow of a hurricane lantern. When visitors from Kolkata stop at the stall, a chance conversation opens a door the family never expected.",
      },
    ],
  });

  // Store Credits & Skip Timecodes in adminStore
  const adminStorePath = 'D:/projects/binodanplus/server/data/admin_store.json';
  let adminStore = {};
  if (fs.existsSync(adminStorePath)) {
    try {
      adminStore = JSON.parse(fs.readFileSync(adminStorePath, 'utf8'));
    } catch (e) {
        // Best effort: carry on without it.
      }
  }
  if (!adminStore.title_credits) adminStore.title_credits = {};
  if (!adminStore.title_timecodes) adminStore.title_timecodes = {};

  adminStore.title_credits[abakTitle.id] = [
    { role: 'director', name: 'Abhijit Roy' },
    { role: 'producer', name: 'Abhijit Roy' },
    { role: 'writer', name: 'Abhijit Roy, Puja Bishwas, John Milton' },
    { role: 'cast', name: 'Nimu Bhowmik, Abhijit Chowdhuri, Sima Das, Tirthankar Chakraborty, Nabanita Pandit' },
  ];
  adminStore.title_timecodes[abakTitle.id] = {
    intro_start_sec: 0,
    intro_end_sec: 117, // 00:01:57
    credits_start_sec: 7108, // 01:58:28
  };

  adminStore.title_credits[aloTitle.id] = [
    { role: 'director', name: 'Alok Roy' },
    { role: 'producer', name: 'Pranab Kumar Sadhukhan, Dali Sharma' },
    { role: 'writer', name: 'Alok Roy' },
    { role: 'cast', name: 'Nishani Sharma, Debashree Naru, Pranab Kumar Sadhukhan, Ritu Biswas, Adhara Purakayasta' },
  ];
  adminStore.title_timecodes[aloTitle.id] = {
    intro_start_sec: 0,
    intro_end_sec: 60, // 00:01:00
    credits_start_sec: 1261, // 00:21:01
  };

  fs.writeFileSync(adminStorePath, JSON.stringify(adminStore, null, 2));

  console.log(`\n🎉 BOTH TITLES SUCCESSFULLY INGESTED & PUBLISHED!`);
  console.log(`1. ABAK BIYE (${abakTitle.id}) -> Slug: ${abakSlug}`);
  console.log(`2. ALO (${aloTitle.id}) -> Slug: ${aloSlug}`);
}

main().catch(err => {
  console.error('FAILED INGESTION:', err);
}).finally(async () => {
  await prisma.$disconnect();
});
