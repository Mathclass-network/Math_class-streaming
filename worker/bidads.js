// Cloudflare Worker that puts the Bidvertiser tag and everything it loads
// behind this site's own origin.
//
// Serve it on <your-domain>/api/bidads/* (see wrangler.jsonc). The page only
// starts using these routes once /api/bidads/cdn.hyperpromote.com/... returns
// the tag, so a static deploy without the Worker keeps loading Bidvertiser
// directly.

const CDN = "https://cdn.hyperpromote.com";

// Hosts the Bidvertiser tag talks to: the script CDN, the ad server that
// answers zone config and ad calls, and the creative/beacon hosts.
const AD_HOSTS = ["hyperpromote.com", "bidvertiser.com"];

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const TEXT_TYPES = /javascript|ecmascript|json|text\/|xml/i;

function hostAllowed(host) {
  const name = String(host || "").toLowerCase();
  return AD_HOSTS.some(
    (allowed) => name === allowed || name.endsWith(`.${allowed}`)
  );
}

// "/api/bidads/cdn.hyperpromote.com/bidvertiser/tags/active/bdvws.js"
//   -> https://cdn.hyperpromote.com/bidvertiser/tags/active/bdvws.js
function upstreamFor(url) {
  const parts = url.pathname.replace(/^\/api\/bidads\/?/, "").split("/");
  let host = CDN;
  if (parts.length > 1 && parts[0].includes(".")) {
    if (!hostAllowed(parts[0])) return null;
    host = `https://${parts.shift().toLowerCase()}`;
  }
  const path = `/${parts.filter(Boolean).join("/")}`;
  const target = path === "/" ? "/bidvertiser/tags/active/bdvws.js" : path;
  return `${host}${target}${url.search}`;
}

// Point URLs inside the proxied tag back at this Worker, so the widget's own
// ad calls, creatives and beacons keep the same origin too. The path stays
// relative so it works on every hostname the Worker answers on.
function rewriteBody(text) {
  return text.replace(
    /(?:https?:)?\/\/([a-z0-9.-]+)(?=[/"'\s?#\\]|$)/gi,
    (match, host) => {
      if (!hostAllowed(host)) return match;
      return `/api/bidads/${host.toLowerCase()}`;
    }
  );
}

// Bidvertiser's ad host serves an incomplete certificate chain. If the edge
// refuses it, retry the same endpoint over plain HTTP instead of dropping the
// ad; the browser only ever talks to this Worker.
async function fetchUpstream(target, init) {
  try {
    return await fetch(target, init);
  } catch (error) {
    if (!target.startsWith("https://")) throw error;
    return fetch(`http://${target.slice("https://".length)}`, init);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/bidads/")) {
      return new Response("Not found", { status: 404 });
    }
    if (!["GET", "HEAD", "POST"].includes(request.method)) {
      return new Response("Method not allowed", {
        status: 405,
        headers: { allow: "GET, HEAD, POST" },
      });
    }

    const target = upstreamFor(url);
    if (!target) {
      return new Response("Host not allowed", { status: 403 });
    }
    const upstreamOrigin = new URL(target).origin;

    const headers = new Headers({
      "user-agent": request.headers.get("user-agent") || DEFAULT_UA,
      accept: request.headers.get("accept") || "*/*",
      "accept-language": request.headers.get("accept-language") || "en-US,en;q=0.9",
      referer: `${upstreamOrigin}/`,
    });
    const requestType = request.headers.get("content-type");
    if (requestType) headers.set("content-type", requestType);

    // The tag script changes rarely, so let the edge cache it; zone config and
    // ad calls must always be live.
    const cache = caches.default;
    // Key on the public URL: zone config and ad calls are per-page, so two
    // hostnames must not share an entry.
    const cacheKey = new Request(url.toString(), { method: "GET" });
    const cacheable = request.method === "GET" && url.pathname.includes("/tags/");
    if (cacheable) {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    }

    let upstream;
    try {
      upstream = await fetchUpstream(target, {
        method: request.method,
        headers,
        body:
          request.method === "POST" ? await request.arrayBuffer() : undefined,
        redirect: "follow",
      });
    } catch {
      return new Response("The ad proxy could not reach Bidvertiser.", {
        status: 502,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    const contentType =
      upstream.headers.get("content-type") ||
      "application/javascript; charset=utf-8";
    const responseHeaders = new Headers({
      "content-type": contentType,
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*",
      "cache-control":
        cacheable && upstream.ok
          ? "public, max-age=0, s-maxage=300, stale-while-revalidate=86400"
          : "no-store",
    });

    if (request.method === "HEAD") {
      return new Response(null, {
        status: upstream.status,
        headers: responseHeaders,
      });
    }

    const body =
      TEXT_TYPES.test(contentType) && upstream.ok
        ? rewriteBody(await upstream.text())
        : await upstream.arrayBuffer();

    const nullBody = upstream.status === 204 || upstream.status === 304;
    const response = new Response(nullBody ? null : body, {
      status: upstream.status,
      headers: responseHeaders,
    });
    if (cacheable && upstream.ok) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  },
};
