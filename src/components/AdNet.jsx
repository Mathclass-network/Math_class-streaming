import { useEffect, useState } from "react";

// Every site runs its own ad zones, and every zone loads from this origin first
// (see api/adnet and worker/adnet.js) so the tags still arrive on devices and
// networks that block the vendor domains. The vendor URL is only used when the
// proxy is missing, slow or refuses the request.
//
// Zones that open their own window are staggered: browsers and blockers drop a
// burst of popup-style loads, so each one gets its own delay instead of firing
// with the page. Container and banner zones have no delay.
const POPUP_DELAY_MS = 1500;
const SECOND_POPUP_DELAY_MS = 7000;

const SITES = {
  "watch.benlaunches.icu": {
    containerId: "container-fdb4ad41f416a32310451e00af334e04",
    zones: [
      {
        src: "/api/adnet/4xfreedom.com/1/d8434965ad66eeec58db7d92ff7ff064",
        direct: "https://4xfreedom.com/1/d8434965ad66eeec58db7d92ff7ff064",
        delay: POPUP_DELAY_MS,
      },
      {
        src: "/api/adnet/dcengg.org/21/fdb4ad41f416a32310451e00af334e04",
        direct: "https://dcengg.org/21/fdb4ad41f416a32310451e00af334e04",
        highPriority: true,
      },
      {
        src: "/api/adnet/dcengg.org/14/318906c45ac7ea54bb4d2a460ed769f7",
        direct: "https://dcengg.org/14/318906c45ac7ea54bb4d2a460ed769f7",
        delay: SECOND_POPUP_DELAY_MS,
      },
    ],
  },
  "videos.mathclass.uk": {
    containerId: "container-0690eeedcbe036f5af0f9cf3947d6d64",
    zones: [
      {
        src: "/api/adnet/aarems.org/1/7d70c2fa0e55c7e4449afc9312e6b407",
        direct: "https://aarems.org/1/7d70c2fa0e55c7e4449afc9312e6b407",
        delay: POPUP_DELAY_MS,
      },
      {
        src: "/api/adnet/bancadeltempoidea.org/21/0690eeedcbe036f5af0f9cf3947d6d64",
        direct:
          "https://bancadeltempoidea.org/21/0690eeedcbe036f5af0f9cf3947d6d64",
        highPriority: true,
      },
      {
        src: "/api/adnet/bancadeltempoidea.org/14/0789e1218285f74471d8d491ffa36be6",
        direct:
          "https://bancadeltempoidea.org/14/0789e1218285f74471d8d491ffa36be6",
        delay: SECOND_POPUP_DELAY_MS,
      },
    ],
    // The 160x300 zone publishes its size through atOptions and writes itself
    // where the script sits. document.write on a loaded React page would wipe
    // the app, so it runs in its own document, exactly like the vendor snippet
    // expects.
    banner: {
      key: "36a319d1179fa878093485da6578cffc",
      width: 160,
      height: 300,
      src: "/api/adnet/bancadeltempoidea.org/22/36a319d1179fa878093485da6578cffc",
      direct:
        "https://bancadeltempoidea.org/22/36a319d1179fa878093485da6578cffc",
    },
  },
};

const SITE_HOSTS = Object.keys(SITES);

const PROBE_TIMEOUT_MS = 2500;

function currentSite() {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname.toLowerCase();
  return SITE_HOSTS.includes(host) ? SITES[host] : null;
}

// A static deploy answers the proxy path with index.html, which a <script>
// happily "loads" and then fails to parse. Ask for the type first, then fall
// back to the vendor URL when the route is missing or slow.
function servedByProxy(url) {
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

// Scripts stay on the page for its whole life: a remount (or React's stricter
// development double-effect) must not inject the same zone twice.
let started = false;

function mountZone(url, zone, proxied) {
  if (document.querySelector(`script[data-adnet="${url}"]`)) return;
  const script = document.createElement("script");
  script.src = url;
  script.async = Boolean(zone.highPriority);
  script.dataset.cfasync = "false";
  script.dataset.adnet = url;
  if (zone.highPriority) script.setAttribute("fetchpriority", "high");
  if (proxied) {
    // The proxy can still fail mid-flight; the vendor URL is the last resort.
    script.onerror = () => {
      script.remove();
      mountZone(zone.direct, zone, false);
    };
  }
  document.head.appendChild(script);
}

// The vendor snippet, byte for byte: atOptions first, then the tag that reads
// it and writes the iframe banner.
function bannerDocument(ad, url) {
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;display:flex;justify-content:center;align-items:center}iframe,img{max-width:100%;border:0}</style>
</head><body>
<script>
  atOptions = {
    'key' : '${ad.key}',
    'format' : 'iframe',
    'height' : ${ad.height},
    'width' : ${ad.width},
    'params' : {}
  };
</script>
<script data-cfasync="false" src="${url}"></script>
</body></html>`;
}

function FrameBanner({ ad }) {
  const [url, setUrl] = useState(ad.src);

  useEffect(() => {
    let live = true;
    servedByProxy(ad.src).then((proxied) => {
      if (live && !proxied) setUrl(ad.direct);
    });
    return () => {
      live = false;
    };
  }, [ad.src, ad.direct]);

  return (
    <iframe
      className="adnet-banner"
      title="Advertisement"
      srcDoc={bannerDocument(ad, url)}
      width={ad.width}
      height={ad.height}
      scrolling="no"
    />
  );
}

export default function AdNet() {
  const site = currentSite();

  useEffect(() => {
    if (!site || started) return undefined;
    started = true;

    const launch = (zone) => {
      servedByProxy(zone.src).then((proxied) =>
        mountZone(proxied ? zone.src : zone.direct, zone, proxied)
      );
    };

    // Delayed zones keep their timer for the life of the page: the slot is
    // mounted once per page, so nothing needs to be torn down.
    for (const zone of site.zones) {
      if (zone.delay) window.setTimeout(() => launch(zone), zone.delay);
      else launch(zone);
    }

    return undefined;
  }, [site]);

  if (!site) return null;

  return (
    <aside className="adnet-row" aria-label="Advertisement">
      <p className="ad-label">Advertisement</p>
      {/* The in-page tag looks this container up by id and fills it. */}
      <div id={site.containerId} className="adnet-slot" />
      {site.banner ? <FrameBanner ad={site.banner} /> : null}
    </aside>
  );
}
