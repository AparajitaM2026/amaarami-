import { prisma } from "../src/lib/prisma.js";

async function main() {
  console.log("Inspecting current database contents...");

  const titles = await prisma.title.findMany({
    select: { id: true, slug: true, original_title: true },
  });
  console.log("Current Titles:", titles);

  const channels = await prisma.liveChannel.findMany({
    select: { id: true, slug: true, name: true },
  });
  console.log("Current Live Channels:", channels);

  const shorts = await prisma.short.findMany({
    select: { id: true, title: true },
  });
  console.log("Current Shorts:", shorts);

  const rows = await prisma.homepageRow.findMany({
    select: { id: true, title: true },
  });
  console.log("Current Homepage Rows:", rows);

  const users = await prisma.user.findMany({
    select: { id: true, email: true, role: true },
  });
  console.log("Current Users:", users);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
