export const config = { maxDuration: 30 };

// The ad networks the sites run: 4xfreedom and dcengg on watch.benlaunches.icu,
// aarems and bancadeltempoidea on videos.mathclass.uk. Only these hosts are
// mirrored, so the route can never be used as an open proxy.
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
// "/api/adnet/4xfreedom.com"              -> https://4xfreedom.com/1/d843...
function upstreamFor(requestUrl) {
  const url = new URL(requestUrl, "https://placeholder.local");
  const parts = url.pathname.replace(/^\/api\/adnet\/?/, "").split("/");
  const host = (parts.shift() || "").toLowerCase();
  const base = baseHost(host);
  if (!base) return null;
  const path = `/${parts.filter(Boolean).join("/")}`;
  const target = path === "/" ? TAG_PATH[base] : path;
  return {
    host: `https://${host}`,
    path: target,
    url: `https://${host}${target}${url.search}`,
  };
}

function isTextType(contentType = "") {
  return /javascript|ecmascript|json|text\/|xml/i.test(contentType);
}

// The zone script changes rarely, so the edge may cache that one response. Ad
// calls and impression beacons must always be live.
function isTagPath(path = "") {
  return /^\/(?:1|14|21|22)\/[^/]+$/.test(path);
}

// Point every URL the tag builds for the mirrored hosts back at this proxy, so
// the popunder library, the in-page widget and their follow-up requests keep
// the same origin. A same-origin path is what makes the tags survive devices
// and networks that block the vendor domains.
function rewriteBody(text) {
  return text.replace(
    /(?:https?:)?\/\/([a-z0-9.-]+)(?=[/"'\s?#\\]|$)/gi,
    (match, host) => {
      if (!hostAllowed(host)) return match;
      return `/api/adnet/${host.toLowerCase()}`;
    }
  );
}

function proxyHeaders(incoming = {}, origin) {
  const headers = {
    "user-agent": incoming["user-agent"] || DEFAULT_UA,
    accept: incoming.accept || "*/*",
    "accept-language": incoming["accept-language"] || "en-US,en;q=0.9",
    // Keep the real page as the referer: the ad servers check the publisher
    // domain, and this page is on the publisher domain.
    referer: incoming.referer || `${origin}/`,
    origin,
  };
  // Ad servers geo-target and filter on the visitor's address, not the
  // function's datacenter address, so keep the original client in front.
  const forwarded =
    incoming["x-forwarded-for"] ||
    incoming["x-real-ip"] ||
    incoming["cf-connecting-ip"];
  if (forwarded) headers["x-forwarded-for"] = forwarded;
  if (incoming["content-type"]) headers["content-type"] = incoming["content-type"];
  return headers;
}

function requestBody(req) {
  if (req.method !== "POST") return undefined;
  if (typeof req.body === "string") return req.body;
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  return undefined;
}

// Same-origin passthrough for the mirrored zones: the tag script, any follow-up
// scripts and styles, zone configuration, creatives and impression beacons.
export default async function handler(req, res) {
  if (!["GET", "HEAD", "POST"].includes(req.method)) {
    res.statusCode = 405;
    res.setHeader("allow", "GET, HEAD, POST");
    res.end("Method not allowed");
    return;
  }

  const upstream = upstreamFor(req.url);
  if (!upstream) {
    res.statusCode = 403;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Host not allowed");
    return;
  }

  let response;
  try {
    response = await fetch(upstream.url, {
      method: req.method,
      headers: proxyHeaders(req.headers, upstream.host),
      body: requestBody(req),
      redirect: "follow",
    });
  } catch {
    res.statusCode = 502;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("The ad proxy could not reach the ad network.");
    return;
  }

  const contentType =
    response.headers.get("content-type") || "application/javascript; charset=utf-8";
  const cacheable =
    req.method === "GET" && response.ok && isTagPath(upstream.path);

  res.statusCode = response.status;
  res.setHeader("content-type", contentType);
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader(
    "cache-control",
    cacheable ? "public, max-age=0, s-maxage=300, stale-while-revalidate=86400" : "no-store"
  );

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (isTextType(contentType) && response.ok) {
    res.end(rewriteBody(buffer.toString("utf8")));
  } else {
    res.end(buffer);
  }
}
