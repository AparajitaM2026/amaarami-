import { prisma } from "./prisma.js";
import { adminStore } from "./adminStore.js";
import { checkChannels } from "./liveHealth.js";

const PUBLISH_EVERY_MS = 60 * 1000;
const HEALTH_EVERY_MS = 15 * 60 * 1000;

/** Publishes scheduled titles whose time has come and takes expired ones down. */
export async function applyPublishSchedule(now = new Date()) {
  const due = await prisma.title.findMany({
    where: { status: "scheduled", publish_at: { lte: now } },
    select: { id: true, original_title: true },
  });
  for (const title of due) {
    await prisma.title.update({ where: { id: title.id }, data: { status: "published" } });
    adminStore.addAudit("scheduler", "catalogue.title.published", "titles", { title_id: title.id, title: title.original_title });
  }

  const expired = Object.entries(adminStore.data.title_meta || {})
    .filter(([, meta]) => meta.unpublish_at && new Date(meta.unpublish_at) <= now)
    .map(([id]) => id);
  if (!expired.length) return;
  const live = await prisma.title.findMany({ where: { id: { in: expired }, status: "published" }, select: { id: true } });
  for (const { id } of live) {
    await prisma.title.update({ where: { id }, data: { status: "archived" } });
    adminStore.addAudit("scheduler", "catalogue.title.archived", "titles", { title_id: id });
  }
}

const every = (ms, name, job) => {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await job();
    } catch (err) {
      console.error(`[Scheduler] ${name} failed:`, err.message);
    } finally {
      running = false;
    }
  }, ms).unref();
};

/** The jobs that run inside the API process. */
export function startScheduler() {
  every(PUBLISH_EVERY_MS, "publish schedule", applyPublishSchedule);
  every(HEALTH_EVERY_MS, "live health", () => checkChannels());
}
