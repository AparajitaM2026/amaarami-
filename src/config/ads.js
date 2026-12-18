/** Google AdSense. The publisher ID is public: it appears in the page and in /ads.txt. */
export const ADSENSE_CLIENT = "ca-pub-6055906451824124";

/** "on" or "off": what the last signed-in visit learned about this viewer. */
const ADS_STATE_KEY = "ads_state";

/**
 * Runs in <head>, where the server cannot know who is watching. A visitor gets
 * ads at once. For someone signed in it waits until settleAds() knows, so a
 * paid viewer and a kids profile are not shown one first. When someone turns
 * ad-free, settleAds() reloads the page once to clear the ads already on it.
 *
 * Policy pages (/legal/...) never load the ad code: someone who opens the
 * privacy policy from Google's consent message reads it before any ad tag
 * runs. Ads load when the visitor moves on to another page.
 */
export const ADS_LOADER = `(function(){
var done=false,wanted=false;
function quiet(){var p=location.pathname;return p==="/legal"||p.indexOf("/legal/")===0}
function go(){if(done||!wanted||quiet())return;done=true;var s=document.createElement("script");s.async=true;s.crossOrigin="anonymous";s.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}";document.head.appendChild(s)}
["pushState","replaceState"].forEach(function(k){var o=history[k];history[k]=function(){var r=o.apply(this,arguments);setTimeout(go,0);return r}});
window.addEventListener("popstate",function(){setTimeout(go,0)});
window.loadAdsOnce=function(){wanted=true;go()};
window.stopAds=function(){wanted=false};
window.adsWereLoaded=function(){return done};
try{var l=window.localStorage;if((l.getItem("base44_access_token")||l.getItem("token"))&&l.getItem("${ADS_STATE_KEY}")!=="on")return}catch(e){}
window.loadAdsOnce();
})();`;

/** Called once the signed-in viewer's profile and plan are known, and when they change. */
export function settleAds({ isKids, isAdFree }) {
  const off = isKids || isAdFree;
  window.localStorage.setItem(ADS_STATE_KEY, off ? "off" : "on");
  // The loader is absent in development and on pages opened in the admin area.
  if (!window.loadAdsOnce) return;
  if (!off) return window.loadAdsOnce();
  window.stopAds();
  // Ads already on the page can only be removed by loading it again.
  if (window.adsWereLoaded()) window.location.reload();
}
