import { useEffect, useRef } from "react";

// The two ad zones the site runs on watch.benlaunches.icu: the 4xfreedom
// popunder tag and the dcengg in-page tag that fills its own container. The
// tags load from this origin first (see api/adnet and worker/adnet.js) so they
// still arrive on devices and networks that block the vendor domains, and fall
// back to the vendor URL if the proxy is not deployed.
const SITE_HOSTS = ["watch.benlaunches.icu"];

export const CONTAINER_ID = "container-fdb4ad41f416a32310451e00af334e04";

const PROBE_TIMEOUT_MS = 2500;

const ZONES = [
  {
    src: "/api/adnet/4xfreedom.com/1/d8434965ad66eeec58db7d92ff7ff064",
    direct: "https://4xfreedom.com/1/d8434965ad66eeec58db7d92ff7ff064",
    highPriority: false,
  },
  {
    src: "/api/adnet/dcengg.org/21/fdb4ad41f416a32310451e00af334e04",
    direct: "https://dcengg.org/21/fdb4ad41f416a32310451e00af334e04",
    highPriority: true,
  },
];

function isAdSite() {
  if (typeof window === "undefined") return false;
  return SITE_HOSTS.includes(window.location.hostname.toLowerCase());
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
  script.async = zone.highPriority;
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

export default function AdNet() {
  const slotRef = useRef(null);

  useEffect(() => {
    if (!isAdSite() || started) return undefined;
    started = true;

    for (const zone of ZONES) {
      servedByProxy(zone.src).then((proxied) =>
        mountZone(proxied ? zone.src : zone.direct, zone, proxied)
      );
    }

    return undefined;
  }, []);

  if (!isAdSite()) return null;

  return (
    <aside className="adnet-row" aria-label="Advertisement">
      <p className="ad-label">Advertisement</p>
      {/* The dcengg tag looks this container up by id and fills it. */}
      <div id={CONTAINER_ID} ref={slotRef} className="adnet-slot" />
    </aside>
  );
}
