import { prisma } from "../src/lib/prisma.js";

async function main() {
  console.log("Starting Master Seeding for BinodanPlus...");

  // 1. Genres
  const genresData = [
    { name: "Action", slug: "action" },
    { name: "Adventure", slug: "adventure" },
    { name: "Comedy", slug: "comedy" },
    { name: "Crime", slug: "crime" },
    { name: "Drama", slug: "drama" },
    { name: "Fantasy", slug: "fantasy" },
    { name: "Horror", slug: "horror" },
    { name: "Mystery", slug: "mystery" },
    { name: "Romance", slug: "romance" },
    { name: "Sci-Fi", slug: "sci-fi" },
    { name: "Thriller", slug: "thriller" },
    { name: "Documentary", slug: "documentary" },
  ];

  const genreMap = {};
  for (const g of genresData) {
    const genre = await prisma.genre.upsert({
      where: { slug: g.slug },
      update: { name: g.name },
      create: g,
    });
    genreMap[g.name] = genre.id;
  }
  console.log("Genres seeded:", Object.keys(genreMap).length);

  // 2. Titles (Movies & Series)
  const titlesData = [
    {
      slug: "shadow-chronicles",
      type: "movie",
      original_title: "Shadow Chronicles",
      release_year: 2026,
      runtime_min: 128,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600",
      genres: ["Action", "Thriller"],
      title: "Shadow Chronicles",
      synopsis_short: "An undercover operative uncovers a conspiracy spanning across multiple syndicates.",
      synopsis_long: "When an elite operative discovers a corrupt faction inside his own agency, he is forced into hiding. Pursued across three continents, he must expose the architects of the conspiracy before they erase every trace of the truth.",
    },
    {
      slug: "sample-nine-winters",
      type: "movie",
      original_title: "Nine Winters",
      release_year: 2015,
      runtime_min: 112,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600",
      genres: ["Drama", "Mystery"],
      title: "Nine Winters",
      synopsis_short: "A cartographer returns to a valley that has kept a secret for nine winters.",
      synopsis_long: "A cartographer returns to the valley she mapped as a student and finds the map has changed without her. Across nine winters the town has kept one question open, and she is the only person who can answer it.",
    },
    {
      slug: "sample-the-understudy",
      type: "movie",
      original_title: "The Understudy",
      release_year: 2019,
      runtime_min: 98,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600",
      genres: ["Drama", "Thriller"],
      title: "The Understudy",
      synopsis_short: "An understudy learns the lead's lines better than the lead does.",
      synopsis_long: "When the lead of a failing production stops showing up, her understudy steps in. What begins as a lucky break turns into something stranger as she starts to live the part off stage.",
    },
    {
      slug: "sample-second-shift",
      type: "movie",
      original_title: "Second Shift",
      release_year: 2021,
      runtime_min: 104,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600",
      genres: ["Crime", "Thriller"],
      title: "Second Shift",
      synopsis_short: "Two night-shift workers witness something they were never meant to see.",
      synopsis_long: "Two night-shift workers at a parcel depot see a van unload at four in the morning. The next day the depot's records show no such delivery, and the pair have to decide how much they want to know.",
    },
    {
      slug: "sample-glass-harbour",
      type: "movie",
      original_title: "Glass Harbour",
      release_year: 2018,
      runtime_min: 121,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600",
      genres: ["Drama", "Romance"],
      title: "Glass Harbour",
      synopsis_short: "A glassblower and a harbour pilot meet in a town that closes at dusk.",
      synopsis_long: "A glassblower and a harbour pilot keep meeting in a town that closes at dusk. Over one summer they build something delicate, and then the harbour changes hands.",
    },
    {
      slug: "sample-harbour-lights",
      type: "series",
      original_title: "Harbour Lights",
      release_year: 2024,
      runtime_min: null,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=600",
      genres: ["Drama", "Mystery"],
      title: "Harbour Lights",
      synopsis_short: "A harbour town's lights switch on by themselves, one house at a time.",
      synopsis_long: "Every night, one more house in a small harbour town lights up without anyone inside. A ferry engineer and a local journalist try to work out what the pattern means before it reaches the water.",
      seasons_count: 2,
    },
    {
      slug: "sample-paper-cities",
      type: "series",
      original_title: "Paper Cities",
      release_year: 2023,
      runtime_min: null,
      maturity_rating_id: "ua13",
      hero_artwork_url: "https://images.unsplash.com/photo-1477959858617-67f30bc75b82?w=1920",
      poster_artwork_url: "https://images.unsplash.com/photo-1477959858617-67f30bc75b82?w=600",
      genres: ["Sci-Fi", "Drama"],
      title: "Paper Cities",
      synopsis_short: "Planners build model cities that quietly start predicting the real ones.",
      synopsis_long: "A team of planners builds paper models of cities that have not been built yet. When the models start matching real streets, the team has to decide whether to keep folding or stop.",
      seasons_count: 2,
    },
  ];

  const episodeTitles = ["First Light", "The Long Edit", "Static Bloom", "False Horizon"];
  const seededTitles = [];

  for (const t of titlesData) {
    const existing = await prisma.title.findUnique({ where: { slug: t.slug } });
    let titleRecord;

    if (!existing) {
      titleRecord = await prisma.title.create({
        data: {
          slug: t.slug,
          type: t.type,
          original_title: t.original_title,
          release_year: t.release_year,
          runtime_min: t.runtime_min,
          maturity_rating_id: t.maturity_rating_id,
          original_language_code: "en",
          status: "published",
          hero_artwork_url: t.hero_artwork_url,
          poster_artwork_url: t.poster_artwork_url,
          thumbnail_artwork_url: t.poster_artwork_url,
          localizations: {
            create: {
              language_code: "en",
              title: t.title,
              synopsis_short: t.synopsis_short,
              synopsis_long: t.synopsis_long,
            },
          },
        },
      });

      // Link genres
      for (const gName of t.genres) {
        const gId = genreMap[gName];
        if (gId) {
          await prisma.titleGenre.create({
            data: { title_id: titleRecord.id, genre_id: gId },
          });
        }
      }

      // If series, create seasons & episodes
      if (t.type === "series" && t.seasons_count) {
        for (let s = 1; s <= t.seasons_count; s++) {
          const season = await prisma.season.create({
            data: {
              title_id: titleRecord.id,
              season_number: s,
              title: `Season ${s}`,
              synopsis: `The gripping continuation in Season ${s}.`,
              status: "published",
            },
          });

          for (let ep = 1; ep <= 3; ep++) {
            await prisma.episode.create({
              data: {
                season_id: season.id,
                episode_number: ep,
                title: episodeTitles[ep - 1] || `Episode ${ep}`,
                synopsis: `Episode ${ep} of Season ${s}: New discoveries change the stakes.`,
                runtime_min: 48,
                status: "published",
              },
            });
          }
        }
      }
    } else {
      titleRecord = existing;
    }

    seededTitles.push(titleRecord);
  }
  console.log("Titles seeded:", seededTitles.length);

  // 3. Live Channels
  const liveChannels = [
    {
      name: "Binodan News 24x7",
      slug: "binodan-news-24x7",
      logo_url: "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Binodan Cinema HD",
      slug: "binodan-cinema-hd",
      logo_url: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Binodan Music Live",
      slug: "binodan-music-live",
      logo_url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
    {
      name: "Binodan Sports 1",
      slug: "binodan-sports-1",
      logo_url: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=300",
      stream_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      is_active: true,
      epg_enabled: true,
    },
  ];

  for (const ch of liveChannels) {
    await prisma.liveChannel.upsert({
      where: { slug: ch.slug },
      update: { name: ch.name, logo_url: ch.logo_url, stream_url: ch.stream_url, is_active: true },
      create: ch,
    });
  }
  console.log("Live channels seeded:", liveChannels.length);

  // 4. Shorts (Vertical video clips)
  const shortsData = [
    {
      title: "Behind the Scenes: High-Speed Chase",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600",
      duration_sec: 45,
      likes_count: 342,
      views_count: 5210,
      status: "published",
    },
    {
      title: "Teaser: Harbour Lights Season 2",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=600",
      duration_sec: 38,
      likes_count: 780,
      views_count: 9400,
      status: "published",
    },
    {
      title: "Director's Vision: Nine Winters",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600",
      duration_sec: 52,
      likes_count: 215,
      views_count: 3100,
      status: "published",
    },
    {
      title: "Making of the Soundtrack",
      playback_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
      thumbnail_url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600",
      duration_sec: 30,
      likes_count: 189,
      views_count: 2800,
      status: "published",
    },
  ];

  for (const s of shortsData) {
    const existing = await prisma.short.findFirst({ where: { title: s.title } });
    if (!existing) {
      await prisma.short.create({ data: s });
    }
  }
  console.log("Shorts seeded:", shortsData.length);

  // 5. Homepage Rows
  const rowsConfig = [
    { title: "Trending Now", sort_order: 1, titles: ["shadow-chronicles", "sample-nine-winters", "sample-the-understudy"] },
    { title: "Binodan Originals", sort_order: 2, titles: ["sample-harbour-lights", "sample-paper-cities", "shadow-chronicles"] },
    { title: "Critically Acclaimed", sort_order: 3, titles: ["sample-glass-harbour", "sample-second-shift", "sample-nine-winters"] },
    { title: "Blockbuster Movies", sort_order: 4, titles: ["shadow-chronicles", "sample-second-shift", "sample-the-understudy"] },
    { title: "Binge-Worthy Series", sort_order: 5, titles: ["sample-harbour-lights", "sample-paper-cities"] },
  ];

  for (const rc of rowsConfig) {
    let row = await prisma.homepageRow.findFirst({ where: { title: rc.title } });
    if (!row) {
      row = await prisma.homepageRow.create({
        data: {
          title: rc.title,
          row_type: "poster",
          sort_order: rc.sort_order,
          is_active: true,
        },
      });
    }

    for (let i = 0; i < rc.titles.length; i++) {
      const slug = rc.titles[i];
      const targetTitle = seededTitles.find((st) => st.slug === slug);
      if (targetTitle) {
        await prisma.homepageRowItem.upsert({
          where: { row_id_title_id: { row_id: row.id, title_id: targetTitle.id } },
          update: { sort_order: i },
          create: { row_id: row.id, title_id: targetTitle.id, sort_order: i },
        });
      }
    }
  }
  console.log("Homepage rows seeded:", rowsConfig.length);

  console.log("Master Seeding Completed Successfully!");
}

main()
  .catch((err) => {
    console.error("Master Seeding error:", err);
  })
  .finally(() => prisma.$disconnect());
