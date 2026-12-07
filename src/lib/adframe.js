import { useEffect, useRef, useState } from "react";

// BidVertiser runs in sandboxed frames with no allow-same-origin: the ad can
// still be seen and clicked inside its own box, but its scripts cannot attach
// click handlers to the rest of the site, so clicking anywhere on the page no
// longer opens an ad.
export const AD_FRAME_SANDBOX =
  "allow-scripts allow-popups allow-popups-to-escape-sandbox";

let frames = 0;

// The frame reports its content height with postMessage (see public/bdv-shim.js).
export function useAdFrameHeight(initial = 0) {
  const idRef = useRef("");
  if (!idRef.current) {
    frames += 1;
    idRef.current = `bdv${Date.now()}${frames}`;
  }
  const [height, setHeight] = useState(initial);

  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.type !== "bdv-size" || data.frame !== idRef.current) return;
      const next = Number(data.height);
      if (Number.isFinite(next) && next >= 0) {
        setHeight((current) => (current === next ? current : next));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return [idRef.current, height];
}
