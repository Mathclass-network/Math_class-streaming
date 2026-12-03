import { useEffect, useRef, useState } from "react";

// BidVertiser banner (pid 945850, bid 2109243). The vendor's BidVertiser.dbm
// script writes its banner with document.write, which a React page cannot
// run after load, so each placement gets its own iframe document where the
// script runs exactly as the snippet intends. The frame grows to fit the
// banner and stays hidden until something actually renders in it.
const SNIPPET = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;display:flex;justify-content:center}img,iframe,table{max-width:100%}</style>
</head><body>
<!-- Begin BidVertiser code -->
<SCRIPT data-cfasync="false" SRC="https://bdv.bidvertiser.com/BidVertiser.dbm?pid=945850&bid=2109243" TYPE="text/javascript"></SCRIPT>
<!-- End BidVertiser code -->
</body></html>`;

export default function BannerAd({ className = "", minHeight = 0 }) {
  const frameRef = useRef(null);
  const [height, setHeight] = useState(minHeight);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    let timer = 0;
    let checks = 0;

    const measure = () => {
      checks += 1;
      try {
        const doc = frame.contentDocument;
        const next = doc?.body ? doc.body.scrollHeight : 0;
        if (next > 0) setHeight((current) => (current === next ? current : next));
      } catch {
        // Cross-origin content: keep the last known height.
      }
      // Banners can arrive late or rotate; keep checking for a while.
      if (checks < 40) timer = window.setTimeout(measure, checks < 10 ? 300 : 1500);
    };

    frame.addEventListener("load", measure);
    timer = window.setTimeout(measure, 300);
    return () => {
      frame.removeEventListener("load", measure);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      className={`banner-ad${height > 0 ? " is-filled" : ""}${className ? ` ${className}` : ""}`}
    >
      <iframe
        ref={frameRef}
        title="Advertisement"
        srcDoc={SNIPPET}
        scrolling="no"
        loading="lazy"
        style={{ height: `${Math.max(height, 1)}px` }}
      />
    </div>
  );
}
