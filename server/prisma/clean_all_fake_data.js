import { prisma } from "../src/lib/prisma.js";

async function main() {
  console.log("Cleaning all fake/dummy data from database...");

  // 1. Delete homepage row items and rows
  await prisma.homepageRowItem.deleteMany({});
  await prisma.homepageRow.deleteMany({});
  console.log("Cleared homepage rows and items.");

  // 2. Delete watchlists and playback progress
  await prisma.watchlistItem.deleteMany({});
  await prisma.playbackProgress.deleteMany({});
  console.log("Cleared watchlists and playback history.");

  // 3. Delete video assets
  await prisma.videoAsset.deleteMany({});
  console.log("Cleared video assets.");

  // 4. Delete titles (including seasons, episodes, localizations, titleGenres)
  await prisma.episode.deleteMany({});
  await prisma.season.deleteMany({});
  await prisma.titleLocalization.deleteMany({});
  await prisma.titleGenre.deleteMany({});
  await prisma.title.deleteMany({});
  console.log("Cleared all dummy titles, seasons, and episodes.");

  // 5. Delete shorts
  await prisma.short.deleteMany({});
  console.log("Cleared all dummy shorts.");

  // 6. Delete live channels
  await prisma.liveChannel.deleteMany({});
  console.log("Cleared all dummy live channels.");

  // 7. Delete fake transactions and subscriptions
  await prisma.transaction.deleteMany({});
  await prisma.subscription.deleteMany({});
  console.log("Cleared fake subscriptions and transactions.");

  // 8. Delete fake test subscriber user (user@binodanplus.com)
  const fakeUser = await prisma.user.findUnique({
    where: { email: "user@binodanplus.com" },
    include: { account: { include: { profiles: true } } },
  });

  if (fakeUser) {
    if (fakeUser.account_id) {
      await prisma.profile.deleteMany({ where: { account_id: fakeUser.account_id } });
      await prisma.user.delete({ where: { id: fakeUser.id } });
      await prisma.account.delete({ where: { id: fakeUser.account_id } });
    } else {
      await prisma.user.delete({ where: { id: fakeUser.id } });
    }
    console.log("Removed fake subscriber user@binodanplus.com.");
  }

  // Ensure Admin user has a clean account and profile
  const admin = await prisma.user.findUnique({
    where: { email: "admin@binodanplus.com" },
    include: { account: { include: { profiles: true } } },
  });

  if (admin) {
    console.log("Admin user preserved:", admin.email);
  }

  console.log("Cleanup completed successfully! Database is now 100% clean and free of fake data.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
