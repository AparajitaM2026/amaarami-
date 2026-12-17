/* global URL */
// Checks the permission rule alone: no function runs and nothing is written.
// Run from server/: node --env-file=.env --test test/functionAccess.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";
import { authorizeFunction } from "../src/lib/functionAccess.js";
import { prisma } from "../src/lib/prisma.js";
import { accountHandlers } from "../src/routes/accounts.admin.js";
import { catalogueHandlers } from "../src/routes/catalogue.admin.js";
import { membershipHandlers } from "../src/routes/membership.admin.js";
import { supportHandlers } from "../src/routes/support.functions.js";

after(() => prisma.$disconnect());

async function ask(name, { user = null, payload = {} } = {}) {
  const answer = { status: 200, body: null };
  const reply = {
    status(code) { answer.status = code; return this; },
    send(body) { answer.body = body; return this; },
  };
  answer.allowed = await authorizeFunction(name, payload, { user }, reply);
  return answer;
}

const sources = ["bridge.routes.js", "admin_features.routes.js", "viewer.functions.js"]
  .map((file) => fs.readFileSync(new URL(`../src/routes/${file}`, import.meta.url), "utf8"))
  .join("\n");
const allNames = [
  ...new Set([
    ...[...sources.matchAll(/case "([a-zA-Z0-9]+_[a-zA-Z0-9_]+)"/g)].map((m) => m[1]),
    ...Object.keys({ ...catalogueHandlers, ...accountHandlers, ...supportHandlers, ...membershipHandlers }),
  ]),
];

const OPEN_TO_ALL = [
  "account_bootstrap", "account_getMine", "authz_getMyAccess", "avatars_list", "campaign_getLanding",
  "catalog_browse", "catalog_getHome", "catalog_getTitle", "catalog_newAndPopular", "catalog_search",
  "devices_registerCurrent", "discovery_homepage", "featureFlags_getForMarket", "featureFlags_listMine",
  "help_article", "help_home", "help_search", "help_vote", "i18n_bundle", "legal_getDocument",
  "live_guide", "live_listChannels", "live_playbackStart", "market_resolveForCountry", "plans_listForMe",
  "playback_heartbeat", "playback_reportError", "playback_start", "playback_stop", "profiles_listMine",
  "ratings_list", "settings_getPublic", "shorts_event", "shorts_feed", "shorts_get",
  "subscription_getMine", "support_ticketCreatePublic", "system_health", "unsubscribe_apply",
];

test("a visitor can only run the viewer functions", async () => {
  const allowed = [];
  for (const name of allNames) if ((await ask(name)).allowed) allowed.push(name);
  assert.ok(allNames.length > 150);
  assert.deepEqual(allowed.filter((name) => !OPEN_TO_ALL.includes(name)), []);
});

test("an unknown function is refused", async () => {
  assert.equal((await ask("something_new")).status, 401);
});

test("a member cannot run admin functions or touch another profile", async () => {
  const user = { id: "00000000-0000-0000-0000-000000000000", email: "nobody@example.test" };
  for (const name of ["subscribers_list", "titles_delete", "title_delete", "settings_upsert"]) {
    const answer = await ask(name, { user });
    assert.equal(answer.allowed, false);
    assert.equal(answer.status, 403);
  }
  assert.equal((await ask("profile_delete", { user, payload: { id: "other" } })).status, 404);
  const payload = { profile_id: "other" };
  assert.equal((await ask("history_list", { user, payload })).allowed, true);
  assert.equal(payload.profile_id, undefined);
});
