import { AD_FRAME_SANDBOX, useAdFrameHeight } from "../lib/adframe.js";

// BidVertiser banner (pid 945850, bid 2109243). The vendor's BidVertiser.dbm
// script writes its banner with document.write, so it runs in its own page
// (public/bdv-banner.html) inside a sandboxed frame. The sandbox keeps the ad
// in its box: it shows, but cannot turn clicks elsewhere on the site into ad
// tabs. The frame grows to fit the banner and stays hidden until it renders.
export default function BannerAd({ className = "", minHeight = 0 }) {
  const [frameId, height] = useAdFrameHeight(minHeight);

  return (
    <div
      className={`banner-ad${height > 0 ? " is-filled" : ""}${className ? ` ${className}` : ""}`}
    >
      <iframe
        title="Advertisement"
        src={`/bdv-banner.html?frame=${frameId}`}
        sandbox={AD_FRAME_SANDBOX}
        scrolling="no"
        loading="lazy"
        style={{ height: `${Math.max(height, 1)}px` }}
      />
    </div>
  );
}
