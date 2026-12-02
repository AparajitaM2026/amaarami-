import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 1. Password hash
  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 2. Admin User & Account
  let adminUser = await prisma.user.findUnique({
    where: { email: "admin@binodanplus.com" },
  });

  if (!adminUser) {
    const adminAccount = await prisma.account.create({
      data: {
        owner_user_id: "temp",
        country: "IN",
        market_code: "IN",
        currency: "INR",
        status: "active",
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: "admin@binodanplus.com",
        password_hash: passwordHash,
        role: "admin",
        user_type: "staff",
        status: "active",
        country: "IN",
        market_code: "IN",
        account_id: adminAccount.id,
      },
    });

    await prisma.account.update({
      where: { id: adminAccount.id },
      data: { owner_user_id: adminUser.id },
    });

    await prisma.profile.create({
      data: {
        account_id: adminAccount.id,
        name: "Admin",
        is_primary: true,
        is_kids: false,
      },
    });
  }

  // 3. Regular Subscriber User & Account
  let testUser = await prisma.user.findUnique({
    where: { email: "user@binodanplus.com" },
  });

  if (!testUser) {
    const userAccount = await prisma.account.create({
      data: {
        owner_user_id: "temp",
        country: "IN",
        market_code: "IN",
        currency: "INR",
        status: "active",
      },
    });

    testUser = await prisma.user.create({
      data: {
        email: "user@binodanplus.com",
        password_hash: passwordHash,
        role: "user",
        user_type: "subscriber",
        status: "active",
        country: "IN",
        market_code: "IN",
        account_id: userAccount.id,
      },
    });

    await prisma.account.update({
      where: { id: userAccount.id },
      data: { owner_user_id: testUser.id },
    });

    await prisma.profile.create({
      data: {
        account_id: userAccount.id,
        name: "Himanshi",
        is_primary: true,
        is_kids: false,
      },
    });

    await prisma.profile.create({
      data: {
        account_id: userAccount.id,
        name: "Kids",
        is_primary: false,
        is_kids: true,
      },
    });
  }

  // 4. Genres
  const genres = [
    { slug: "action", name: "Action" },
    { slug: "drama", name: "Drama" },
    { slug: "comedy", name: "Comedy" },
    { slug: "thriller", name: "Thriller" },
    { slug: "romance", name: "Romance" },
    { slug: "sci-fi", name: "Sci-Fi" },
    { slug: "documentary", name: "Documentary" },
  ];

  for (const g of genres) {
    await prisma.genre.upsert({
      where: { slug: g.slug },
      update: {},
      create: g,
    });
  }

  // 5. Subscription Plans
  const plans = [
    {
      slug: "basic",
      name: "Basic Mobile",
      description: "Watch on 1 mobile phone or tablet in 720p HD",
      max_profiles: 1,
      max_concurrent_streams: 1,
      max_resolution: "720p",
      price_monthly: 149,
      price_yearly: 999,
    },
    {
      slug: "standard",
      name: "Standard Super",
      description: "Watch on 2 screens simultaneously in Full HD 1080p",
      max_profiles: 2,
      max_concurrent_streams: 2,
      max_resolution: "1080p",
      price_monthly: 299,
      price_yearly: 1999,
    },
    {
      slug: "premium",
      name: "Premium 4K Ultra",
      description: "Watch on 4 screens in 4K Ultra HD + Dolby Atmos",
      max_profiles: 4,
      max_concurrent_streams: 4,
      max_resolution: "4k",
      price_monthly: 499,
      price_yearly: 3999,
    },
  ];

  for (const p of plans) {
    const plan = await prisma.plan.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: p.description,
        max_profiles: p.max_profiles,
        max_concurrent_streams: p.max_concurrent_streams,
        max_resolution: p.max_resolution,
      },
      create: {
        slug: p.slug,
        name: p.name,
        description: p.description,
        max_profiles: p.max_profiles,
        max_concurrent_streams: p.max_concurrent_streams,
        max_resolution: p.max_resolution,
      },
    });

    // Monthly price
    const existingMonthly = await prisma.planPrice.findFirst({
      where: { plan_id: plan.id, interval: "month" },
    });
    if (!existingMonthly) {
      await prisma.planPrice.create({
        data: {
          plan_id: plan.id,
          market_code: "IN",
          currency: "INR",
          interval: "month",
          price_amount: p.price_monthly,
        },
      });
    }

    // Yearly price
    const existingYearly = await prisma.planPrice.findFirst({
      where: { plan_id: plan.id, interval: "year" },
    });
    if (!existingYearly) {
      await prisma.planPrice.create({
        data: {
          plan_id: plan.id,
          market_code: "IN",
          currency: "INR",
          interval: "year",
          price_amount: p.price_yearly,
        },
      });
    }
  }

  // 6. Sample Live TV Channel
  await prisma.liveChannel.upsert({
    where: { slug: "binodan-live-1" },
    update: {},
    create: {
      name: "Binodan News 24x7",
      slug: "binodan-live-1",
      logo_url: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
  });

  // 7. Sample Movies & Series
  const actionGenre = await prisma.genre.findUnique({ where: { slug: "action" } });

  const sampleMovie = await prisma.title.upsert({
    where: { slug: "shadow-chronicles" },
    update: {},
    create: {
      type: "movie",
      slug: "shadow-chronicles",
      original_title: "Shadow Chronicles",
      release_year: 2026,
      runtime_min: 124,
      status: "published",
      hero_artwork_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600",
      thumbnail_artwork_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400",
      localizations: {
        create: {
          language_code: "en",
          title: "Shadow Chronicles",
          synopsis_short: "An undercover operative uncovers a conspiracy threatening the global network.",
          synopsis_long: "When an elite undercover operative discovers an ancient syndicate infiltrating modern satellite networks, he must navigate an intricate web of betrayal and deception.",
        },
      },
    },
  });

  if (actionGenre) {
    await prisma.titleGenre.upsert({
      where: {
        title_id_genre_id: {
          title_id: sampleMovie.id,
          genre_id: actionGenre.id,
        },
      },
      update: {},
      create: {
        title_id: sampleMovie.id,
        genre_id: actionGenre.id,
      },
    });
  }

  // 8. Sample Shorts
  const existingShort = await prisma.short.findFirst({
    where: { title: "Behind the Scenes: High-Speed Chase" },
  });
  if (!existingShort) {
    await prisma.short.create({
      data: {
        title: "Behind the Scenes: High-Speed Chase",
        description: "How our stunt team pulled off the impossible alley turn.",
        playback_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
        thumbnail_url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500",
        duration_sec: 45,
        status: "published",
        likes_count: 1420,
        views_count: 15300,
      },
    });
  }

  // 9. Homepage Rows
  let trendingRow = await prisma.homepageRow.findFirst({
    where: { title: "Trending Now" },
  });
  if (!trendingRow) {
    trendingRow = await prisma.homepageRow.create({
      data: {
        title: "Trending Now",
        row_type: "carousel",
        sort_order: 1,
        is_active: true,
      },
    });

    await prisma.homepageRowItem.create({
      data: {
        row_id: trendingRow.id,
        title_id: sampleMovie.id,
        sort_order: 1,
      },
    });
  }

  // 10. System Settings
  const settings = [
    { key: "app.name", value: "BinodanPlus", value_type: "string", is_public: true },
    { key: "app.environment", value: "production", value_type: "string", is_public: true },
    { key: "media.cdn_url", value: "https://media.binodanplus.com", value_type: "string", is_public: true },
  ];

  for (const s of settings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  console.log("Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
