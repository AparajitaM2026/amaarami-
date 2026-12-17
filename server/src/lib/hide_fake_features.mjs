/* global console */
import fs from 'fs';

// 1. Update SubscriberHeader.jsx
let header = fs.readFileSync('D:/projects/binodanplus/src/components/layout/SubscriberHeader.jsx', 'utf8');
header = header.replace(
  /const NAV_LINKS = \[[\s\S]*?\];/,
  `const NAV_LINKS = [
  { to: "/", labelKey: "nav.home", exact: true },
  { to: "/movies", labelKey: "nav.movies" },
  { to: "/new", labelKey: "nav.new_popular" },
  { to: "/my-list", labelKey: "nav.my_list" },
];`
);
fs.writeFileSync('D:/projects/binodanplus/src/components/layout/SubscriberHeader.jsx', header);
console.log('✅ SubscriberHeader.jsx updated');

// 2. Update MobileTabBar.jsx
let mobile = fs.readFileSync('D:/projects/binodanplus/src/components/layout/MobileTabBar.jsx', 'utf8');
mobile = mobile.replace(
  /const TABS = \[[\s\S]*?\];/,
  `const TABS = [
  { to: "/", labelKey: "nav.home", Icon: Home, exact: true },
  { to: "/movies", labelKey: "nav.movies", Icon: Clapperboard },
  { to: "/search", labelKey: "nav.search", Icon: Search },
  { to: "/my-list", labelKey: "nav.my_list", Icon: List },
  { to: "/profiles", labelKey: "nav.profile", Icon: User },
];`
);
fs.writeFileSync('D:/projects/binodanplus/src/components/layout/MobileTabBar.jsx', mobile);
console.log('✅ MobileTabBar.jsx updated');

// 3. Update HomeRows.jsx to skip any shorts / live rows
let homeRows = fs.readFileSync('D:/projects/binodanplus/src/components/subscriber/HomeRows.jsx', 'utf8');
homeRows = homeRows.replace(
  /if \(row\.row_type === "shorts"\) \{[\s\S]*?return \([\s\S]*?\);\s*\}/,
  `if (row.row_type === "shorts") return null;`
);
homeRows = homeRows.replace(
  /if \(row\.row_type === "live_channels"\) \{[\s\S]*?return \([\s\S]*?\);\s*\}/,
  `if (row.row_type === "live_channels") return null;`
);
homeRows = homeRows.replace(
  /if \(row\.row_type === "live_now"\) \{[\s\S]*?return \([\s\S]*?\);\s*\}/,
  `if (row.row_type === "live_now") return null;`
);
fs.writeFileSync('D:/projects/binodanplus/src/components/subscriber/HomeRows.jsx', homeRows);
console.log('✅ HomeRows.jsx updated');

// 4. Update shorts.index.jsx and live.index.jsx to redirect to home
const redirectCode = (target) => `import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_subscriber/${target}/")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
  component: () => null,
});
`;

fs.writeFileSync('D:/projects/binodanplus/src/routes/_subscriber/shorts.index.jsx', redirectCode('shorts'));
fs.writeFileSync('D:/projects/binodanplus/src/routes/_subscriber/live.index.jsx', redirectCode('live'));
console.log('✅ shorts and live routes redirected to home');
