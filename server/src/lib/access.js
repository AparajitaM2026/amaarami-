/**
 * How films are opened to viewers.
 *
 * Anyone can watch free with ads, without an account. A paid account watches
 * without ads (see membership.js).
 * Set ACCESS_MODE=svod in server/.env to go back to subscription-only viewing;
 * src/config/access.js is the matching switch for the website.
 */
export const FREE_ACCESS = process.env.ACCESS_MODE !== "svod";
