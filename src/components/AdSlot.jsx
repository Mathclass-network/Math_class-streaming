import { useEffect, useRef } from "react";

// BidVertiser widget for video.mathclass.uk. The vendor's snippet renames its
// own container to a cache-busted id and then looks that id up again, so every
// placement needs its own id and script tag — a shared id would only ever fill
// the first slot on the page.
const OWNER_ID = 2109243;
const TAG_PATH = "bidvertiser/tags/active/bdvws.js";
// First choice: our own /api/bidads route, which the Vercel function and the
// Cloudflare Worker both serve. A blocker that hides hyperpromote.com then
// still gets the tag from this origin.
const PROXY_URL = `/api/bidads/cdn.hyperpromote.com/${TAG_PATH}`;
const DIRECT_URL = `https://cdn.hyperpromote.com/${TAG_PATH}`;
const PROBE_TIMEOUT_MS = 2500;

let mounted = 0;

// The proxy only exists when the deploy has serverless functions. A static
// deploy answers the path with index.html, which a <script> happily "loads"
// and then fails to parse, so ask for the type before injecting.
function proxyServesTag(url) {
  if (typeof fetch !== "function") return Promise.resolve(false);
  const probe = fetch(url, { method: "HEAD", cache: "no-store" })
    .then((response) => {
      const type = response.headers.get("content-type") || "";
      return response.ok && /javascript|ecmascript/i.test(type);
    })
    .catch(() => false);
  const timeout = new Promise((resolve) =>
    window.setTimeout(() => resolve(false), PROBE_TIMEOUT_MS)
  );
  return Promise.race([probe, timeout]);
}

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

    let cancelled = false;

    const mount = (base) => {
      const script = document.createElement("script");
      script.type = "text/javascript";
      script.async = true;
      script.src = `${base}?${query}`;
      host.appendChild(script);
      return script;
    };

    proxyServesTag(`${PROXY_URL}?${query}`).then((proxied) => {
      if (cancelled) return;
      const script = mount(proxied ? PROXY_URL : DIRECT_URL);
      if (proxied) {
        // The route can still fail mid-flight; fall back to the vendor's CDN.
        script.onerror = () => {
          if (cancelled) return;
          script.remove();
          mount(DIRECT_URL);
        };
      }
    });

    return () => {
      cancelled = true;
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
