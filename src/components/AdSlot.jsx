import { useEffect, useRef } from "react";

// BidVertiser widget for video.mathclass.uk. The vendor's snippet renames its
// own container to a cache-busted id and then looks that id up again, so every
// placement needs its own id and script tag — a shared id would only ever fill
// the first slot on the page.
const OWNER_ID = 2109243;

let mounted = 0;

export default function AdSlot({
  rows = 1,
  cols = 5,
  mobileCols = 2,
  textPos = "left",
  imageWidth = 300,
  className = "",
}) {
  const hostRef = useRef(null);
  const idRef = useRef("");

  if (!idRef.current) {
    mounted += 1;
    idRef.current = `ntv_${OWNER_ID}${Date.now()}${mounted}`;
  }

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    host.id = idRef.current;
    host.innerHTML = "";

    const params = {
      bvwidgetid: idRef.current,
      bvlinksownid: OWNER_ID,
      rows,
      cols,
      textpos: textPos,
      imagewidth: imageWidth,
      mobilecols: mobileCols,
      cb: new Date().getTime(),
    };
    const query = Object.keys(params)
      .map((key) => `${key}=${encodeURIComponent(params[key])}`)
      .join("&");

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = `https://cdn.hyperpromote.com/bidvertiser/tags/active/bdvws.js?${query}`;
    host.appendChild(script);

    return () => {
      script.remove();
      host.innerHTML = "";
    };
  }, [cols, imageWidth, mobileCols, rows, textPos]);

  return (
    <div
      ref={hostRef}
      id={idRef.current}
      className={`ad-slot-host${className ? ` ${className}` : ""}`}
    />
  );
}
