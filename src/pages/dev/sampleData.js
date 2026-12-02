import { t } from "@/i18n";

/**
 * Sample data for the demo screens. Invented titles, neutral gradient artwork —
 * no real films and no copyrighted artwork.
 */

// Development sample only. Generated in Base44; not part of the catalogue; not migrated.
export const SAMPLE_HERO_IMAGES = [
  "https://media.base44.com/images/public/6aec69fdc3f30f56f49fb2a7/4b0c6d693_generated_image.png",
  "https://media.base44.com/images/public/6aec69fdc3f30f56f49fb2a7/b4fae8035_generated_image.png",
  "https://media.base44.com/images/public/6aec69fdc3f30f56f49fb2a7/5b468e15f_generated_image.png",
];

export const COLOR_TOKENS = [
  { name: "bg", value: "#0B0B0F", usage: "Page background" },
  { name: "surface", value: "#15151C", usage: "Cards and panels" },
  { name: "elevated", value: "#1E1E27", usage: "Menus and modals" },
  { name: "border", value: "#2A2A35", usage: "Dividers and outlines" },
  { name: "text", value: "#F5F5F7", usage: "Primary text" },
  { name: "text-muted", value: "#A1A1AA", usage: "Secondary text" },
  { name: "text-subtle", value: "#71717A", usage: "Tertiary text" },
  { name: "accent", value: "#F2A900", usage: "Primary actions, focus, progress" },
  { name: "accent-hover", value: "#FFBE2E", usage: "Accent hover" },
  { name: "on-accent", value: "#0B0B0F", usage: "Text on accent" },
  { name: "success", value: "#22C55E", usage: "Positive states" },
  { name: "warning", value: "#F59E0B", usage: "Caution states" },
  { name: "danger", value: "#EF4444", usage: "Destructive states" },
  { name: "info", value: "#3B82F6", usage: "Informational states" },
  { name: "dev", value: "#D946EF", usage: "DEV badge only" },
];

export const TYPE_SCALE = [
  { size: "56", className: "text-d1", note: "Hero headline" },
  { size: "40", className: "text-d2", note: "Page title, large" },
  { size: "32", className: "text-d3", note: "Page title" },
  { size: "24", className: "text-d4", note: "Section title" },
  { size: "20", className: "text-xl", note: "Card title" },
  { size: "18", className: "text-lg", note: "Row heading" },
  { size: "16", className: "text-base", note: "Body" },
  { size: "14", className: "text-sm", note: "UI text" },
  { size: "12", className: "text-xs", note: "Caption, labels" },
];

export const SAMPLE_POSTERS = [
  { id: "p1", title: "Nine Winters", year: "2025", maturity: "sixteen_plus", badge: "New" },
  { id: "p2", title: "Harbour Lights", year: "2024", maturity: "thirteen_plus" },
  { id: "p3", title: "The Understudy", year: "2025", maturity: "sixteen_plus" },
  { id: "p4", title: "Second Shift", year: "2023", maturity: "eighteen_plus" },
  { id: "p5", title: "Glass Harbour", year: "2024", maturity: "seven_plus" },
  { id: "p6", title: "Room Tone", year: "2024", maturity: "u" },
];

export const SAMPLE_LANDSCAPE = [
  { id: "l1", title: "Paper Cities", subtitle: "S1 E3 · 42 min left", progress: 34 },
  { id: "l2", title: "Low Tide", subtitle: "1 h 51 min remaining", progress: 62 },
  { id: "l3", title: "Static Bloom", subtitle: "S1 E6 · 31 min left", progress: 21 },
];

export const SAMPLE_HERO = [
  {
    id: "h1",
    title: "The Quiet Signal",
    synopsis:
      "A radio engineer picks up a transmission nobody else can hear, and the town around her starts to answer back.",
    maturity: "thirteen_plus",
    badge: "New",
  },
  {
    id: "h2",
    title: "Northern Lines",
    synopsis: "Two night-shift workers follow a railway line that does not appear on any map.",
    maturity: "sixteen_plus",
  },
];

export const SAMPLE_TABLE_ROWS = [
  { id: "r1", title: "Nine Winters", type: "Film", status: "Published", updated: "2026-11-02" },
  { id: "r2", title: "Harbour Lights", type: "Series", status: "In review", updated: "2026-10-28" },
  { id: "r3", title: "The Understudy", type: "Film", status: "Draft", updated: "2026-10-21" },
  { id: "r4", title: "Second Shift", type: "Film", status: "Published", updated: "2026-10-14" },
  { id: "r5", title: "Room Tone", type: "Series", status: "Scheduled", updated: "2026-10-03" },
];

export const STATUS_VARIANT = {
  Published: "success",
  "In review": "warning",
  Draft: "neutral",
  Scheduled: "info",
};

/* ------------------------------- home page ------------------------------- */

export const SAMPLE_HERO_SLIDES = [
  {
    id: "slide-1",
    title: "The Quiet Signal",
    synopsis:
      "A radio engineer picks up a transmission nobody else can hear, and the town around her starts to answer back.",
    maturity: "thirteen_plus",
    badge: t("common.new"),
    slug: "the-quiet-signal",
    imageUrl: SAMPLE_HERO_IMAGES[0],
  },
  {
    id: "slide-2",
    title: "Northern Lines",
    synopsis: "Two night-shift workers follow a railway line that does not appear on any map.",
    maturity: "sixteen_plus",
    badge: t("common.top_10"),
    slug: "northern-lines",
    imageUrl: SAMPLE_HERO_IMAGES[1],
  },
  {
    id: "slide-3",
    title: "After the Monsoon",
    synopsis: "A family returns to a house that has been waiting for them longer than they know.",
    maturity: "seven_plus",
    slug: "after-the-monsoon",
    imageUrl: SAMPLE_HERO_IMAGES[2],
  },
];

export const SAMPLE_CONTINUE_WATCHING = [
  { id: "cw-1", title: "Paper Cities", subtitle: "S1 E3 · 42 min left", slug: "paper-cities", progress: 34 },
  { id: "cw-2", title: "Low Tide", subtitle: "1 h 51 min left", slug: "low-tide", progress: 62 },
  { id: "cw-3", title: "The Long Edit", subtitle: "S2 E1 · 18 min left", slug: "the-long-edit", progress: 78 },
  { id: "cw-4", title: "Static Bloom", subtitle: "S1 E6 · 31 min left", slug: "static-bloom", progress: 21 },
];

export const SAMPLE_TRENDING = [
  { id: "t-1", title: "Nine Winters", year: "2025", maturity: "sixteen_plus", badge: t("common.top_10"), slug: "nine-winters" },
  { id: "t-2", title: "Harbour Lights", year: "2024", maturity: "thirteen_plus", slug: "harbour-lights" },
  { id: "t-3", title: "The Understudy", year: "2025", maturity: "sixteen_plus", slug: "the-understudy" },
  { id: "t-4", title: "Second Shift", year: "2023", maturity: "eighteen_plus", slug: "second-shift" },
  { id: "t-5", title: "Glass Harbour", year: "2024", maturity: "seven_plus", slug: "glass-harbour" },
  { id: "t-6", title: "The Quiet Signal", year: "2025", maturity: "thirteen_plus", badge: t("common.new"), slug: "the-quiet-signal" },
];

export const SAMPLE_NEW_ARRIVALS = [
  { id: "n-1", title: "After the Monsoon", year: "2025", maturity: "seven_plus", badge: t("common.new"), slug: "after-the-monsoon" },
  { id: "n-2", title: "Northern Lines", year: "2025", maturity: "sixteen_plus", slug: "northern-lines" },
  { id: "n-3", title: "Copper Fields", year: "2024", maturity: "thirteen_plus", slug: "copper-fields" },
  { id: "n-4", title: "The Last Screening", year: "2025", maturity: "sixteen_plus", slug: "the-last-screening" },
  { id: "n-5", title: "Salt & Iron", year: "2023", maturity: "eighteen_plus", slug: "salt-and-iron" },
  { id: "n-6", title: "Room Tone", year: "2024", maturity: "u", slug: "room-tone" },
];