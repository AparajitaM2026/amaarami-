import { useState } from "react";
import { brand } from "@/config/brand";
import markPng from "@/assets/brand/logo-mark.png";

/**
 * The start-up intro: the round AmaarAmi mark on the dark screen, like a
 * streaming app's opening ident. It sits in the server-rendered document so
 * it shows on every full load (app start) before the app hydrates, plays a
 * pure-CSS animation, and is removed once it has faded out. Client-side
 * navigation never shows it again.
 */
export function AppSplash() {
  const [done, setDone] = useState(false);
  if (done) return null;

  return (
    <div
      className="app-splash"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setDone(true);
      }}
    >
      <div className="app-splash__glow" />
      <img className="app-splash__mark" src={markPng} alt="" width="160" height="160" draggable="false" />
      <span className="sr-only">{brand.app_name}</span>
    </div>
  );
}

export default AppSplash;
