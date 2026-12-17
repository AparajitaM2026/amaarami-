/**
 * The help centre and saved replies a new site starts with, and the clean-up of
 * the demo rows older installs were seeded with. Rows staff have edited are
 * never touched: a demo row only counts while it still has its original title.
 */
const at = "2026-12-17T00:00:00.000Z";

export const HELP_CATEGORIES = [
  {
    id: "hc_getting_started",
    slug: "getting-started",
    name: "Getting started",
    description: "Watching for free, accounts and My List",
    sort_order: 1,
    is_published: true,
  },
  {
    id: "hc_streaming",
    slug: "watching-and-devices",
    name: "Watching & devices",
    description: "Playback, live TV and devices",
    sort_order: 2,
    is_published: true,
  },
  {
    id: "hc_account",
    slug: "account-and-family",
    name: "Account & family",
    description: "Profiles, children and privacy",
    sort_order: 3,
    is_published: true,
  },
];

const article = (id, category_id, slug, title, summary, body, keywords) => ({
  id,
  category_id,
  slug,
  title,
  summary,
  body,
  keywords,
  helpful_votes: 0,
  is_published: true,
  updated_at: at,
});

export const HELP_ARTICLES = [
  article(
    "ha_free",
    "hc_getting_started",
    "is-amaarami-free",
    "Is AmaarAmi free?",
    "Yes. Films, series, shorts and live TV are free to watch.",
    "Everything on AmaarAmi is free to watch..\n\nAdvertising on our pages pays for the service.",
    ["free", "price", "plan", "ads", "advertising", "card"],
  ),
  article(
    "ha_account",
    "hc_getting_started",
    "do-i-need-an-account",
    "Do I need an account?",
    "No. An account only keeps your own things, such as My List.",
    "You can press play without signing in.\n\nWith a free account you can also:\n\n- keep titles in My List\n- continue a film on another device where you stopped\n- add profiles for your family, including a kids profile",
    ["account", "sign in", "sign up", "register", "my list", "resume"],
  ),
  article(
    "ha_devices",
    "hc_streaming",
    "supported-devices",
    "Which devices can I watch on?",
    "Any phone, tablet or computer with an up-to-date browser.",
    "Open amaarami.com in an up-to-date version of Chrome, Edge, Firefox or Safari on a phone, tablet or computer.",
    ["device", "browser", "phone", "tablet", "computer"],
  ),
  article(
    "ha_playback",
    "hc_streaming",
    "video-not-playing",
    "A video does not play or keeps stopping",
    "Four things to try, and how to tell us.",
    "1. Reload the page.\n2. Check that another website opens quickly.\n3. Try a different browser, or turn off your VPN.\n4. If it still fails, contact us with the name of the title and the device you use.\n\nLive TV depends on the channel's own broadcast. When a channel is off air, try again later.",
    ["buffering", "not playing", "error", "slow", "live tv"],
  ),
  article(
    "ha_kids",
    "hc_account",
    "kids-profile",
    "How do I set up a kids profile?",
    "A kids profile only shows titles rated for young children.",
    "Sign in, open Profiles and add a profile with the kids option turned on.\n\nA kids profile only lists titles rated U or U/A 7+.",
    ["kids", "children", "profile", "age", "rating"],
  ),
  article(
    "ha_privacy",
    "hc_account",
    "my-data",
    "How do I get or delete my data?",
    "Send a request from your account's Privacy page.",
    "Sign in, open Account and choose Privacy. From there you can ask for a copy of your data, a correction, or the deletion of your account.",
    ["privacy", "delete account", "data", "copy"],
  ),
];

const reply = (id, title, category, body) => ({ id, title, category, body, is_active: true });

export const CANNED_REPLIES = [
  reply(
    "cr_greet",
    "Greeting",
    "other",
    "Hello {{customer_name}},\n\nThank you for writing to AmaarAmi. We are looking into your message ({{ticket_number}}) and will answer here.",
  ),
  reply(
    "cr_troubleshoot",
    "Video does not play",
    "playback",
    "Hello {{customer_name}},\n\nSorry about the trouble. Please try this:\n\n1. Reload the page\n2. Turn off your VPN, if you use one\n3. Try another browser\n\nIf it still fails, reply with the name of the title and your device. More help: {{help_url}}",
  ),
  reply(
    "cr_free",
    "AmaarAmi is free",
    "account",
    "Hello {{customer_name}},\n\nEverything on AmaarAmi is free to watch. An account only keeps My List and the place where you stopped watching.",
  ),
];

/** The rows earlier versions were seeded with: collection → id → original title. */
const DEMO = {
  help_categories: {
    hc_getting_started: "Getting Started",
    hc_billing: "Billing & Subscriptions",
    hc_streaming: "Watching & Devices",
  },
  help_articles: {
    ha_devices: "Supported Devices and Smart TVs",
    ha_billing: "How to manage, cancel or change your plan",
    ha_audio_subs: "Changing audio languages and subtitles",
  },
  canned_replies: {
    cr_greet: "Friendly Greeting",
    cr_troubleshoot: "Streaming & Buffering Troubleshooting",
    cr_refund: "Refund Policy Explanation",
  },
  content_requests: {
    cr_001: "Sonar Kella 4K Restored",
    cr_002: "Hirak Rajar Deshe",
    cr_003: "Feluda: Gangtokey Gondogol",
  },
};
const STARTERS = { help_categories: HELP_CATEGORIES, help_articles: HELP_ARTICLES, canned_replies: CANNED_REPLIES };

/** Swaps untouched demo rows for the starters. → true when something changed */
export function replaceDemoRows(data) {
  let changed = false;
  for (const [name, titles] of Object.entries(DEMO)) {
    const rows = data[name] || [];
    const kept = rows.filter((row) => titles[row.id] !== (row.name ?? row.title) || !titles[row.id]);
    if (kept.length === rows.length) continue;
    const taken = new Set(kept.map((row) => row.id));
    data[name] = [...(STARTERS[name] || []).filter((row) => !taken.has(row.id)), ...kept];
    changed = true;
  }
  // An edited article keeps its category, even one we no longer start with.
  const categories = new Set((data.help_categories || []).map((row) => row.id));
  for (const row of data.help_articles || []) {
    if (!categories.has(row.category_id) && row.category_id === "hc_billing") row.category_id = "hc_getting_started";
  }
  const requests = data.data_requests || [];
  const real = requests.filter((row) => row.account_id !== "acc_demo");
  if (real.length !== requests.length) {
    data.data_requests = real;
    changed = true;
  }
  return changed;
}
