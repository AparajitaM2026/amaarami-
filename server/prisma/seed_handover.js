import "dotenv/config";
import { prisma } from "../src/lib/prisma.js";
import bcrypt from "bcryptjs";

async function main() {
  console.log("Seeding Handover Pack Data for BinodanPlus / CinemaVault...");

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Get Plan Prices for Subscriptions
  const premiumPrice = await prisma.planPrice.findFirst({
    where: { plan: { name: { contains: "Premium" } } },
  });
  const basicPrice = await prisma.planPrice.findFirst({
    where: { plan: { name: { contains: "Basic" } } },
  });

  // 2. Account 1: aparajita@ottsol.com (Super Admin, Owner, India)
  console.log("Creating/Updating aparajita@ottsol.com...");
  let aparajitaUser = await prisma.user.findUnique({
    where: { email: "aparajita@ottsol.com" },
    include: { account: { include: { profiles: true } } },
  });

  let aparajitaAccount = aparajitaUser?.account;

  if (!aparajitaAccount) {
    aparajitaAccount = await prisma.account.create({
      data: {
        owner_user_id: "temp",
        country: "IN",
        market_code: "IN",
        currency: "INR",
        status: "active",
      },
    });

    aparajitaUser = await prisma.user.create({
      data: {
        email: "aparajita@ottsol.com",
        password_hash: passwordHash,
        role: "admin",
        user_type: "staff",
        status: "active",
        country: "IN",
        market_code: "IN",
        account_id: aparajitaAccount.id,
      },
    });

    await prisma.account.update({
      where: { id: aparajitaAccount.id },
      data: { owner_user_id: aparajitaUser.id },
    });

    // 5 Profiles: Aparajita, Ahana (Kids), Home, Living Room, Guest
    const profileNames = [
      { name: "Aparajita", is_primary: true, is_kids: false },
      { name: "Ahana", is_primary: false, is_kids: true },
      { name: "Home", is_primary: false, is_kids: false },
      { name: "Living Room", is_primary: false, is_kids: false },
      { name: "Guest", is_primary: false, is_kids: false },
    ];

    for (const p of profileNames) {
      await prisma.profile.create({
        data: {
          account_id: aparajitaAccount.id,
          name: p.name,
          is_primary: p.is_primary,
          is_kids: p.is_kids,
        },
      });
    }

    // Complimentary Premium Subscription
    if (premiumPrice) {
      await prisma.subscription.create({
        data: {
          account_id: aparajitaAccount.id,
          plan_price_id: premiumPrice.id,
          status: "active",
          current_period_start: new Date(),
          current_period_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  // 3. Account 2: sumana@ottsol.com (Subscriber, India, Paid Premium)
  console.log("Creating/Updating sumana@ottsol.com...");
  let sumanaUser = await prisma.user.findUnique({ where: { email: "sumana@ottsol.com" } });
  if (!sumanaUser) {
    const sumanaAccount = await prisma.account.create({
      data: {
        owner_user_id: "temp",
        country: "IN",
        market_code: "IN",
        currency: "INR",
        status: "active",
      },
    });

    sumanaUser = await prisma.user.create({
      data: {
        email: "sumana@ottsol.com",
        password_hash: passwordHash,
        role: "user",
        user_type: "subscriber",
        status: "active",
        country: "IN",
        market_code: "IN",
        account_id: sumanaAccount.id,
      },
    });

    await prisma.account.update({
      where: { id: sumanaAccount.id },
      data: { owner_user_id: sumanaUser.id },
    });

    await prisma.profile.create({
      data: {
        account_id: sumanaAccount.id,
        name: "Sumana",
        is_primary: true,
        is_kids: false,
      },
    });

    if (premiumPrice) {
      const sub = await prisma.subscription.create({
        data: {
          account_id: sumanaAccount.id,
          plan_price_id: premiumPrice.id,
          status: "active",
          current_period_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      // Invoice 1: OTS-2026-000001 (₹149.00)
      await prisma.transaction.create({
        data: {
          account_id: sumanaAccount.id,
          subscription_id: sub.id,
          amount: 149.00,
          currency: "INR",
          status: "success",
          provider: "razorpay",
          provider_tx_id: "OTS-2026-000001",
        },
      });

      // Invoice 2: OTS-2026-000002 (₹199.97)
      await prisma.transaction.create({
        data: {
          account_id: sumanaAccount.id,
          subscription_id: sub.id,
          amount: 199.97,
          currency: "INR",
          status: "success",
          provider: "razorpay",
          provider_tx_id: "OTS-2026-000002",
        },
      });
    }
  }

  // 4. Account 3: rishika@ottsol.com (Subscriber, Nigeria / GLOBAL, 7-day trial)
  console.log("Creating/Updating rishika@ottsol.com...");
  let rishikaUser = await prisma.user.findUnique({ where: { email: "rishika@ottsol.com" } });
  if (!rishikaUser) {
    const rishikaAccount = await prisma.account.create({
      data: {
        owner_user_id: "temp",
        country: "NG",
        market_code: "GLOBAL",
        currency: "USD",
        status: "active",
      },
    });

    rishikaUser = await prisma.user.create({
      data: {
        email: "rishika@ottsol.com",
        password_hash: passwordHash,
        role: "user",
        user_type: "subscriber",
        status: "active",
        country: "NG",
        market_code: "GLOBAL",
        account_id: rishikaAccount.id,
      },
    });

    await prisma.account.update({
      where: { id: rishikaAccount.id },
      data: { owner_user_id: rishikaUser.id },
    });

    await prisma.profile.create({
      data: {
        account_id: rishikaAccount.id,
        name: "Rishika",
        is_primary: true,
        is_kids: false,
      },
    });

    if (basicPrice) {
      await prisma.subscription.create({
        data: {
          account_id: rishikaAccount.id,
          plan_price_id: basicPrice.id,
          status: "trialing",
          current_period_start: new Date(),
          current_period_end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  // 5. Canonical Live TV Channels (Nova News, Pulse Music, Arena Sports, Cine One, Little Stars Kids, Spice Kitchen)
  console.log("Seeding Canonical Live TV Channels...");
  const channels = [
    {
      name: "Nova News",
      slug: "nova-news",
      logo_url: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Pulse Music",
      slug: "pulse-music",
      logo_url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Arena Sports",
      slug: "arena-sports",
      logo_url: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Cine One",
      slug: "cine-one",
      logo_url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Little Stars Kids",
      slug: "little-stars-kids",
      logo_url: "https://images.unsplash.com/photo-1566140967404-b8b393279a2a?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Spice Kitchen",
      slug: "spice-kitchen",
      logo_url: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
  ];

  for (const ch of channels) {
    await prisma.liveChannel.upsert({
      where: { slug: ch.slug },
      update: { name: ch.name, logo_url: ch.logo_url, stream_url: ch.stream_url, is_active: true },
      create: ch,
    });
  }

  // 6. Canonical 5 Bengali Music Shorts Originals in series "Bangla Gaan"
  console.log("Seeding Bangla Gaan Shorts series...");
  const bengaliShorts = [
    {
      title: "Ak phali chand",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600",
      duration_sec: 42,
      likes_count: 512,
      views_count: 8900,
      status: "published",
    },
    {
      title: "Bodhu micha rag korona",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600",
      duration_sec: 36,
      likes_count: 420,
      views_count: 6700,
      status: "published",
    },
    {
      title: "Ami Hridoyer Kotha",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600",
      duration_sec: 48,
      likes_count: 630,
      views_count: 10400,
      status: "published",
    },
    {
      title: "O Amar Dorodi",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1477959858617-67f30bc75b82?w=600",
      duration_sec: 50,
      likes_count: 310,
      views_count: 4500,
      status: "published",
    },
    {
      title: "Maha Mrityunjay Mantra",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600",
      duration_sec: 60,
      likes_count: 1200,
      views_count: 18200,
      status: "published",
    },
  ];

  for (const s of bengaliShorts) {
    const existing = await prisma.short.findFirst({ where: { title: s.title } });
    if (!existing) {
      await prisma.short.create({ data: s });
    }
  }

  console.log("Handover Seeding Completed Successfully!");
}

main()
  .catch((err) => {
    console.error("Handover Seeding error:", err);
  })
  .finally(() => prisma.$disconnect());
