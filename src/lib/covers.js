const COVERS_CACHE = "mcn-covers-v2";

/**
 * Cache an image URL into CacheStorage so it is saved locally on the device.
 */
export async function saveCover(url) {
  if (!url || typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cache = await window.caches.open(COVERS_CACHE);
    const match = await cache.match(url);
    if (!match) {
      // Use no-cors mode for third-party CDNs so opaque image responses can still be stored
      const response = await fetch(url, { mode: "no-cors" });
      if (response && (response.ok || response.type === "opaque")) {
        await cache.put(url, response);
      }
    }
  } catch {
    // Silent failover; browser caching remains intact
  }
}

/**
 * Check if a cover is already stored locally.
 */
export async function hasSavedCover(url) {
  if (!url || typeof window === "undefined" || !("caches" in window)) return false;
  try {
    const cache = await window.caches.open(COVERS_CACHE);
    const match = await cache.match(url);
    return Boolean(match);
  } catch {
    return false;
  }
}
