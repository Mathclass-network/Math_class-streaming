// Cloudflare Worker that mirrors the ad zones behind this site's own origin, so
// the tags still work on devices and networks that block the vendor domains.
//
// Serve it on <your-domain>/api/adnet/* (see wrangler.jsonc). The page only
// starts using these routes once /api/adnet/dcengg.org/21/... answers with a
// script, so a static deploy without the Worker keeps loading the tags
// directly.

// 4xfreedom and dcengg run on watch.benlaunches.icu; aarems and
// bancadeltempoidea run on videos.mathclass.uk.
const AD_HOSTS = [
  "4xfreedom.com",
  "dcengg.org",
  "aarems.org",
  "bancadeltempoidea.org",
];

// Zone path for each network. A script that re-reads its own src (for example
// via document.currentScript.src) can land on the bare host again, so the
// route answers that with the tag instead of a 404.
const TAG_PATH = {
  "4xfreedom.com": "/1/d8434965ad66eeec58db7d92ff7ff064",
  "dcengg.org": "/21/fdb4ad41f416a32310451e00af334e04",
  "aarems.org": "/1/7d70c2fa0e55c7e4449afc9312e6b407",
  "bancadeltempoidea.org": "/21/0690eeedcbe036f5af0f9cf3947d6d64",
};

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const TEXT_TYPES = /javascript|ecmascript|json|text\/|xml/i;

function baseHost(host) {
  const name = String(host || "").toLowerCase();
  return AD_HOSTS.find(
    (allowed) => name === allowed || name.endsWith(`.${allowed}`)
  );
}

function hostAllowed(host) {
  return Boolean(baseHost(host));
}

// "/api/adnet/dcengg.org/21/fdb4ad41..." -> https://dcengg.org/21/fdb4ad41...
function upstreamFor(url) {
  const parts = url.pathname.replace(/^\/api\/adnet\/?/, "").split("/");
  const host = (parts.shift() || "").toLowerCase();
  const base = baseHost(host);
  if (!base) return null;
  const path = `/${parts.filter(Boolean).join("/")}`;
  return {
    origin: `https://${host}`,
    path: path === "/" ? TAG_PATH[base] : path,
    url: `https://${host}${path === "/" ? TAG_PATH[base] : path}${url.search}`,
  };
}

// Point every URL the tag builds for the mirrored hosts back at this Worker, so
// the popunder library, the in-page widget and their follow-up requests keep
// the same origin.
function rewriteBody(text) {
  return text.replace(
    /(?:https?:)?\/\/([a-z0-9.-]+)(?=[/"'\s?#\\]|$)/gi,
    (match, host) => {
      if (!hostAllowed(host)) return match;
      return `/api/adnet/${host.toLowerCase()}`;
    }
  );
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/adnet/")) {
      return new Response("Not found", { status: 404 });
    }
    if (!["GET", "HEAD", "POST"].includes(request.method)) {
      return new Response("Method not allowed", {
        status: 405,
        headers: { allow: "GET, HEAD, POST" },
      });
    }

    const upstream = upstreamFor(url);
    if (!upstream) {
      return new Response("Host not allowed", { status: 403 });
    }

    const headers = new Headers({
      "user-agent": request.headers.get("user-agent") || DEFAULT_UA,
      accept: request.headers.get("accept") || "*/*",
      "accept-language":
        request.headers.get("accept-language") || "en-US,en;q=0.9",
      // Keep the real page as the referer: the ad servers check the publisher
      // domain, and this page is on the publisher domain.
      referer: request.headers.get("referer") || `${upstream.origin}/`,
      origin: upstream.origin,
    });
    // Ad servers geo-target and filter on the visitor's address, not the
    // Worker's, so keep the original client in front.
    const clientIp = request.headers.get("cf-connecting-ip");
    if (clientIp) headers.set("x-forwarded-for", clientIp);
    const requestType = request.headers.get("content-type");
    if (requestType) headers.set("content-type", requestType);

    // The zone script changes rarely, so let the edge cache that one response.
    // Zone configuration and ad calls must always be live.
    const cacheable =
      request.method === "GET" &&
      /^\/(?:1|14|21|22)\/[^/]+$/.test(upstream.path);
    const cacheKey = new Request(url.toString(), { method: "GET" });
    if (cacheable) {
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    }

    let response;
    try {
      response = await fetch(upstream.url, {
        method: request.method,
        headers,
        body:
          request.method === "POST" ? await request.arrayBuffer() : undefined,
        redirect: "follow",
      });
    } catch {
      return new Response("The ad proxy could not reach the ad network.", {
        status: 502,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    const contentType =
      response.headers.get("content-type") ||
      "application/javascript; charset=utf-8";
    const responseHeaders = new Headers({
      "content-type": contentType,
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*",
      "cache-control":
        cacheable && response.ok
          ? "public, max-age=0, s-maxage=300, stale-while-revalidate=86400"
          : "no-store",
    });

    if (request.method === "HEAD") {
      return new Response(null, {
        status: response.status,
        headers: responseHeaders,
      });
    }

    const body =
      TEXT_TYPES.test(contentType) && response.ok
        ? rewriteBody(await response.text())
        : await response.arrayBuffer();

    const nullBody = response.status === 204 || response.status === 304;
    const proxied = new Response(nullBody ? null : body, {
      status: response.status,
      headers: responseHeaders,
    });
    if (cacheable && response.ok) {
      ctx.waitUntil(caches.default.put(cacheKey, proxied.clone()));
    }
    return proxied;
  },
};
