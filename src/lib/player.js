// VidFast binds its stream handshake to the requesting page, so the player is
// always loaded straight from the provider instead of our /embed proxy.
export const PLAYER_API = "https://vidfast.vc";

export function idOf(meta) {
  return String(meta?.moviedb_id || meta?.id || meta?.imdb_id || "");
}

function playerParams({ autoplay = true, startAt = 0, theme = "E8B25F" } = {}) {
  const params = new URLSearchParams({
    theme: String(theme || "E8B25F").replace(/^#/, ""),
    title: "false",
    poster: "true",
    autoPlay: autoplay ? "true" : "false",
  });
  if (Number.isFinite(startAt) && startAt > 0) {
    params.set("startAt", String(Math.floor(startAt)));
  }
  return params.toString();
}

export function movieUrl(id, options = {}) {
  return `${PLAYER_API}/movie/${encodeURIComponent(id)}?${playerParams(options)}`;
}

export function episodeUrl(id, season, episode, options = {}) {
  return `${PLAYER_API}/tv/${encodeURIComponent(id)}/${season}/${episode}?${playerParams(options)}`;
}
