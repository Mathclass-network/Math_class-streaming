import AdSlot from "./AdSlot.jsx";
import BannerAd from "./BannerAd.jsx";

// A full-width strip of sponsored tiles between the shelves, with a
// BidVertiser banner on top.
export default function AdBreak() {
  return (
    <section className="ad-row" aria-label="Advertisement">
      <p className="ad-label">Advertisement</p>
      <BannerAd />
      <div className="ad-row-slot">
        <AdSlot />
      </div>
    </section>
  );
}
