// This site is private to its visitors: the HTML and headers already say
// noindex, and known crawler user agents are refused before they reach a page.
// The list stays on named crawlers so in-app browsers are never turned away by
// a broad "bot" match.
const CRAWLER_UA =
  /googlebot|adsbot-google|bingbot|msnbot|yandexbot|yandeximages|baiduspider|duckduckbot|applebot|slurp|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|chatgpt-user|oai-searchbot|ccbot|google-extended|claude-web|anthropic-ai|perplexitybot|ia_archiver|archive\.org_bot|crawler|spider/i;

export function isCrawlerUserAgent(userAgent) {
  return CRAWLER_UA.test(String(userAgent || ""));
}
