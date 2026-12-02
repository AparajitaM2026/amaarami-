import { prisma } from "../src/lib/prisma.js";

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: "user@binodanplus.com" },
    include: { account: true },
  });
  const plan = await prisma.plan.findFirst({
    where: { slug: "standard" },
    include: { prices: true },
  });

  if (user && plan && plan.prices.length > 0) {
    const existing = await prisma.subscription.findFirst({
      where: { account_id: user.account_id },
    });
    if (!existing) {
      const sub = await prisma.subscription.create({
        data: {
          account_id: user.account_id,
          plan_price_id: plan.prices[0].id,
          status: "active",
          current_period_start: new Date(),
          current_period_end: new Date(Date.now() + 30 * 24 * 3600 * 1000),
          cancel_at_period_end: false,
        },
      });
      console.log("Created active subscription:", sub.id);
    } else {
      console.log("Subscription already exists:", existing.id);
    }
  }

  // Also seed a video asset for Shadow Chronicles if none exists
  const title = await prisma.title.findFirst({ where: { slug: "shadow-chronicles" } });
  if (title) {
    const asset = await prisma.videoAsset.findFirst({ where: { title_id: title.id } });
    if (!asset) {
      const createdAsset = await prisma.videoAsset.create({
        data: {
          title_id: title.id,
          source_file_name: "shadow_chronicles_4k_master.mp4",
          status: "ready",
          duration_sec: 7680,
          manifest_url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
        },
      });
      console.log("Created video asset:", createdAsset.id);
    }
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
