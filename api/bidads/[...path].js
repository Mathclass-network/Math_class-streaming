export const config = { maxDuration: 30 };

const CDN = "https://cdn.hyperpromote.com";

// Hosts the Bidvertiser tag talks to: the script CDN, the ad server that
// answers zone config and ad calls, and the creative/beacon hosts.
const AD_HOSTS = ["hyperpromote.com", "bidvertiser.com"];

function hostAllowed(host) {
  const name = String(host || "").toLowerCase();
  return AD_HOSTS.some(
    (allowed) => name === allowed || name.endsWith(`.${allowed}`)
  );
}

// "/api/bidads/cdn.hyperpromote.com/bidvertiser/tags/active/bdvws.js"
//   -> https://cdn.hyperpromote.com/bidvertiser/tags/active/bdvws.js
function upstreamFor(requestUrl) {
  const url = new URL(requestUrl, "https://placeholder.local");
  const parts = url.pathname.replace(/^\/api\/bidads\/?/, "").split("/");
  let host = CDN;
  if (parts.length > 1 && parts[0].includes(".") && hostAllowed(parts[0])) {
    host = `https://${parts.shift().toLowerCase()}`;
  }
  const path = `/${parts.filter(Boolean).join("/")}`;
  const target = path === "/" ? "/bidvertiser/tags/active/bdvws.js" : path;
  return { host, url: `${host}${target}${url.search}` };
}

function isTextType(contentType = "") {
  return /javascript|ecmascript|json|text\/|xml/i.test(contentType);
}

// Point URLs inside the proxied tag back at this proxy, so the widget's own
// ad calls, creatives and beacons keep the same origin too. The path is
// relative on purpose: the tag only ever runs inside a page on this site, and
// a relative path survives whatever host a proxy or tunnel reports.
function rewriteBody(text) {
  return text.replace(
    /(?:https?:)?\/\/([a-z0-9.-]+)(?=[/"'\s?#\\]|$)/gi,
    (match, host) => {
      if (!hostAllowed(host)) return match;
      return `/api/bidads/${host.toLowerCase()}`;
    }
  );
}

function proxyHeaders(incoming = {}, host) {
  const headers = {
    "user-agent":
      incoming["user-agent"] ||
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    accept: incoming.accept || "*/*",
    "accept-language": incoming["accept-language"] || "en-US,en;q=0.9",
    referer: `${host}/`,
  };
  if (incoming["content-type"]) headers["content-type"] = incoming["content-type"];
  return headers;
}

// Bidvertiser's ad host serves an incomplete certificate chain: browsers repair
// it themselves, Node refuses it. The same endpoints answer over plain HTTP,
// so retry there instead of dropping the ad.
async function fetchUpstream(url, init) {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (!url.startsWith("https://")) throw error;
    return fetch(`http://${url.slice("https://".length)}`, init);
  }
}

function requestBody(req) {
  if (req.method !== "POST") return undefined;
  if (typeof req.body === "string") return req.body;
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  return undefined;
}

// Same-origin passthrough for the Bidvertiser tag: the widget script, its
// follow-up scripts, zone config, creatives and impression beacons.
export default async function handler(req, res) {
  if (!["GET", "HEAD", "POST"].includes(req.method)) {
    res.statusCode = 405;
    res.setHeader("allow", "GET, HEAD, POST");
    res.end("Method not allowed");
    return;
  }

  const { host, url } = upstreamFor(req.url);
  const body = requestBody(req);

  let upstream;
  try {
    upstream = await fetchUpstream(url, {
      method: req.method,
      headers: proxyHeaders(req.headers, host),
      body,
      redirect: "follow",
    });
  } catch {
    res.statusCode = 502;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("The ad proxy could not reach Bidvertiser.");
    return;
  }

  const contentType =
    upstream.headers.get("content-type") ||
    "application/javascript; charset=utf-8";
  res.statusCode = upstream.status;
  res.setHeader("content-type", contentType);
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader(
    "cache-control",
    upstream.status === 200 && url.includes("/tags/")
      ? "public, max-age=0, s-maxage=300, stale-while-revalidate=86400"
      : "no-store"
  );
  if (req.method === "HEAD") {
    res.end();
    return;
  }

  const buffer = Buffer.from(await upstream.arrayBuffer());
  if (isTextType(contentType) && upstream.status === 200) {
    res.end(rewriteBody(buffer.toString("utf8")));
  } else {
    res.end(buffer);
  }
}
