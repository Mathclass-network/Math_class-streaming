import { AD_FRAME_SANDBOX, useAdFrameHeight } from "../lib/adframe.js";

// BidVertiser native widget. It runs in its own page (public/bdv-widget.html)
// inside a sandboxed frame, so the vendor's scripts cannot reach the main page
// and open ads when someone clicks anywhere on the site. The ad itself still
// shows and works inside its box.
export default function AdSlot({
  rows = 1,
  cols = 5,
  mobileCols = 2,
  textPos = "left",
  imageWidth = 300,
  className = "",
}) {
  const [frameId, height] = useAdFrameHeight(0);
  const query = new URLSearchParams({
    frame: frameId,
    rows: String(rows),
    cols: String(cols),
    mobilecols: String(mobileCols),
    textpos: textPos,
    imagewidth: String(imageWidth),
  }).toString();

  return (
    <div className={`ad-slot-host${className ? ` ${className}` : ""}`}>
      <iframe
        title="Advertisement"
        src={`/bdv-widget.html?${query}`}
        sandbox={AD_FRAME_SANDBOX}
        scrolling="no"
        loading="lazy"
        style={{
          display: "block",
          width: "100%",
          border: 0,
          background: "transparent",
          height: `${Math.max(height, 1)}px`,
        }}
      />
    </div>
  );
}
