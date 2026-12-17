import { prisma } from "./prisma.js";

/** The age ratings, lowest first. `id` is the code titles carry in the database. */
export const RATINGS = [
  { id: "U", name: "U · All ages", code: "U", min_age: 0 },
  { id: "U/A 7+", name: "U/A 7+", code: "U/A 7+", min_age: 7 },
  { id: "U/A 13+", name: "U/A 13+", code: "U/A 13+", min_age: 13 },
  { id: "U/A 16+", name: "U/A 16+", code: "U/A 16+", min_age: 16 },
  { id: "A (18+)", name: "A · Adults only (18+)", code: "A (18+)", min_age: 18 },
];

const KIDS_MAX_AGE = 7;
const ADULT = 18;
// A title without a valid rating is treated as one for older teenagers.
const UNRATED_AGE = 16;

// Ids the app used before. "all" and "u_a_16" were set automatically, never chosen.
const OLD_PROFILE_RATINGS = { "7_plus": 7, "13_plus": 13, "16_plus": 16, "18_plus": ADULT };

const ageOf = (id) => RATINGS.find((row) => row.id === id)?.min_age;

/** The oldest rating a profile may watch. */
export function profileAge(profile) {
  const chosen = ageOf(profile?.maturity_rating_id) ?? OLD_PROFILE_RATINGS[profile?.maturity_rating_id] ?? ADULT;
  return profile?.is_kids ? Math.min(chosen, KIDS_MAX_AGE) : chosen;
}

/** Resolves to a test: may this profile see that title? No profile = a visitor, who sees everything. */
export async function titleFilter(profileId) {
  const profile = profileId
    ? await prisma.profile.findUnique({
        where: { id: profileId },
        select: { is_kids: true, maturity_rating_id: true },
      })
    : null;
  if (!profile) return () => true;
  const age = profileAge(profile);
  return (title) => age >= ADULT || (ageOf(title.maturity_rating_id) ?? UNRATED_AGE) <= age;
}
