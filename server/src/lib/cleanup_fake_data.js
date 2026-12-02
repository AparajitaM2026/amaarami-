import { prisma } from './prisma.js';

async function cleanupFakeData() {
  console.log('🧹 [AmaarAmi] Starting full cleanup of fake and sample data...');

  const realSlugs = ['abak-biye', 'alo'];

  // 1. Find all fake titles
  const fakeTitles = await prisma.title.findMany({
    where: {
      slug: { notIn: realSlugs }
    },
    select: { id: true, slug: true, original_title: true }
  });

  console.log(`Found ${fakeTitles.length} fake/sample titles to purge:`, fakeTitles.map(t => `${t.slug} (${t.original_title})`));

  const fakeIds = fakeTitles.map(t => t.id);

  if (fakeIds.length > 0) {
    // Delete relations first
    await prisma.homepageRowItem.deleteMany({ where: { title_id: { in: fakeIds } } });
    await prisma.playbackProgress.deleteMany({ where: { title_id: { in: fakeIds } } });
    await prisma.watchlistItem.deleteMany({ where: { title_id: { in: fakeIds } } });
    await prisma.titleGenre.deleteMany({ where: { title_id: { in: fakeIds } } });
    await prisma.titleLocalization.deleteMany({ where: { title_id: { in: fakeIds } } });
    
    // Check seasons and episodes
    const fakeSeasons = await prisma.season.findMany({ where: { title_id: { in: fakeIds } }, select: { id: true } });
    const fakeSeasonIds = fakeSeasons.map(s => s.id);
    if (fakeSeasonIds.length > 0) {
      await prisma.episode.deleteMany({ where: { season_id: { in: fakeSeasonIds } } });
      await prisma.season.deleteMany({ where: { id: { in: fakeSeasonIds } } });
    }

    // Now delete the fake titles
    const deleteResult = await prisma.title.deleteMany({
      where: { id: { in: fakeIds } }
    });
    console.log(`✅ Purged ${deleteResult.count} fake titles.`);
  }

  // 2. Delete fake video assets
  const fakeAssets = await prisma.videoAsset.deleteMany({
    where: {
      playback_url: { contains: 'test-streams.mux.dev' }
    }
  });
  console.log(`✅ Purged ${fakeAssets.count} fake video assets.`);

  // 3. Purge fake live channels (all pointing to mux test streams)
  const fakeChannels = await prisma.liveChannel.deleteMany({
    where: {
      OR: [
        { stream_url: { contains: 'test-streams.mux.dev' } },
        { name: { contains: 'Binodan' } },
        { name: { in: ['Nova News', 'Pulse Music', 'Arena Sports', 'Cine One', 'Little Stars Kids', 'Spice Kitchen'] } }
      ]
    }
  });
  console.log(`✅ Purged ${fakeChannels.count} fake live channels.`);

  // 4. Setup clean Homepage Rows
  await prisma.homepageRowItem.deleteMany({});
  await prisma.homepageRow.deleteMany({});

  const row1 = await prisma.homepageRow.create({
    data: {
      title: 'Trending Movies',
      row_type: 'poster',
      sort_order: 1,
      is_active: true
    }
  });

  const row2 = await prisma.homepageRow.create({
    data: {
      title: 'AmaarAmi Exclusives',
      row_type: 'poster',
      sort_order: 2,
      is_active: true
    }
  });

  const row3 = await prisma.homepageRow.create({
    data: {
      title: 'Bengali Masterpieces',
      row_type: 'poster',
      sort_order: 3,
      is_active: true
    }
  });

  // Get real title IDs
  const realTitles = await prisma.title.findMany({
    where: { slug: { in: realSlugs } }
  });

  for (const r of [row1, row2, row3]) {
    let order = 1;
    for (const t of realTitles) {
      await prisma.homepageRowItem.create({
        data: {
          row_id: r.id,
          title_id: t.id,
          sort_order: order++
        }
      });
    }
  }
  console.log(`✅ Configured clean homepage rows with real titles.`);

  // 5. Update any admin user email
  await prisma.user.updateMany({
    where: { email: 'admin@binodanplus.com' },
    data: { email: 'admin@amaarami.com' }
  });
  console.log(`✅ Updated admin user email to admin@amaarami.com.`);

  console.log('🎉 Cleanup complete! Neon PostgreSQL is now 100% clean and dynamic.');
  process.exit(0);
}

cleanupFakeData().catch((err) => {
  console.error('❌ Cleanup failed:', err);
  process.exit(1);
});
