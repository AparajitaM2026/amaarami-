import { prisma } from "../src/lib/prisma.js";

async function main() {
  const users = await prisma.user.count();
  const plans = await prisma.plan.count();
  const settings = await prisma.systemSetting.count();
  const titles = await prisma.title.count();
  const channels = await prisma.liveChannel.count();
  const shorts = await prisma.short.count();
  const rows = await prisma.homepageRow.count();

  console.log("Database Status Check:");
  console.log({
    users,
    plans,
    settings,
    titles,
    channels,
    shorts,
    rows,
  });

  const admin = await prisma.user.findFirst({
    where: { role: "admin" },
    include: { account: { include: { profiles: true } } },
  });
  console.log("Admin account:", admin?.email, "Profiles count:", admin?.account?.profiles?.length);

  const plansList = await prisma.plan.findMany({
    select: { name: true, slug: true, max_resolution: true, prices: { select: { interval: true, price_amount: true, currency: true } } },
  });
  console.log("Plans in DB:", JSON.stringify(plansList, null, 2));

  const settingsList = await prisma.systemSetting.findMany();
  console.log("Settings in DB:", settingsList.map((s) => `${s.key}=${s.value}`));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
