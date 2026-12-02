import AdSlot from "./AdSlot.jsx";

// A full-width strip of sponsored tiles between the shelves.
export default function AdBreak() {
  return (
    <section className="ad-row" aria-label="Advertisement">
      <p className="ad-label">Advertisement</p>
      <div className="ad-row-slot">
        <AdSlot />
      </div>
    </section>
  );
}
