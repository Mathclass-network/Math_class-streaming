// Cloudflare Workers entry for math_class:network. It serves the built site
// from ./dist and keeps the same-origin proxies the app expects: /embed/* for
// the VidFast player, /api/adcash/* for the Adcash library, /api/bidads/* for
// the Bidvertiser tag and /api/adnet/* for the 4xfreedom and dcengg zones.

import {
  isTextType,
  proxyHeaders,
  rewriteBody,
  targetUrl,
} from "../api/_rewrite.js";
import adcash from "./adcash.js";
import adnet from "./adnet.js";
import bidads from "./bidads.js";
import { isCrawlerUserAgent } from "./crawlers.js";

async function embed(request) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { allow: "GET, HEAD" },
    });
  }

  let upstream;
  try {
    upstream = await fetch(targetUrl(request.url), {
      method: request.method,
      headers: proxyHeaders(Object.fromEntries(request.headers)),
      redirect: "follow",
    });
  } catch {
    return new Response("The player proxy could not reach VidFast.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const contentType =
    upstream.headers.get("content-type") || "application/octet-stream";
  const headers = new Headers({
    "content-type": contentType,
    "access-control-allow-origin": "*",
    "cache-control":
      upstream.status === 200
        ? "public, max-age=0, s-maxage=60, stale-while-revalidate=300"
        : "no-store",
  });

  if (request.method === "HEAD") {
    return new Response(null, { status: upstream.status, headers });
  }

  const body = isTextType(contentType)
    ? rewriteBody(await upstream.text())
    : await upstream.arrayBuffer();

  return new Response(body, { status: upstream.status, headers });
}

export default {
  async fetch(request, env, ctx) {
    // Crawlers get a closed door rather than the page.
    if (isCrawlerUserAgent(request.headers.get("user-agent"))) {
      return new Response("Not available to crawlers.", {
        status: 404,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "x-robots-tag": "noindex, nofollow, noarchive, nosnippet, noimageindex",
          "cache-control": "no-store",
        },
      });
    }

    const url = new URL(request.url);

    if (url.pathname === "/embed" || url.pathname.startsWith("/embed/")) {
      return embed(request);
    }

    if (url.pathname.startsWith("/api/adcash/")) {
      return adcash.fetch(request, env, ctx);
    }

    if (url.pathname.startsWith("/api/bidads/")) {
      return bidads.fetch(request, env, ctx);
    }

    if (url.pathname.startsWith("/api/adnet/")) {
      return adnet.fetch(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};
