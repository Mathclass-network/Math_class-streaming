const API = "https://v3-cinemeta.strem.io";
const TIMEOUT_MS = 14000;
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

// In-memory cache for fast instant switches
const memoryCache = new Map();

// Inflight requests map to deduplicate parallel requests
const inflight = new Map();

function getStorageCache(path) {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`mcn_cat_${path}`);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (Date.now() - entry.time < CACHE_TTL_MS) {
      return entry.data;
    }
  } catch {
    // SessionStorage might be disabled in strict privacy modes
  }
  return null;
}

function setStorageCache(path, data) {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      `mcn_cat_${path}`,
      JSON.stringify({ time: Date.now(), data })
    );
  } catch {
    // Storage quota might be exceeded
  }
}

function getCached(path) {
  const mem = memoryCache.get(path);
  if (mem && Date.now() - mem.time < CACHE_TTL_MS) {
    return mem.data;
  }
  const stored = getStorageCache(path);
  if (stored) {
    memoryCache.set(path, { time: Date.now(), data: stored });
    return stored;
  }
  return null;
}

function saveCache(path, data) {
  memoryCache.set(path, { time: Date.now(), data });
  setStorageCache(path, data);
}

function requestOptions() {
  const options = { headers: { accept: "application/json" } };
  if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
    options.signal = AbortSignal.timeout(TIMEOUT_MS);
  }
  return options;
}

async function fetchWithRetry(path, retries = 1) {
  try {
    const response = await fetch(`${API}${path}`, requestOptions());
    if (!response.ok) {
      throw new Error(`Cinemeta responded ${response.status}`);
    }
    const data = await response.json();
    saveCache(path, data);
    return data;
  } catch (error) {
    // If we have any cached version (even stale), return it as a resilient fallback
    const fallback = memoryCache.get(path)?.data || getStorageCache(path);
    if (fallback) {
      return fallback;
    }
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return fetchWithRetry(path, retries - 1);
    }
    throw error;
  }
}

function request(path) {
  const cached = getCached(path);
  if (cached) return Promise.resolve(cached);

  const pending = inflight.get(path);
  if (pending) return pending;

  const requestPromise = fetchWithRetry(path)
    .catch((error) => {
      inflight.delete(path);
      throw error;
    })
    .finally(() => {
      inflight.delete(path);
    });

  inflight.set(path, requestPromise);
  return requestPromise;
}

function scoreOf(meta) {
  const rating = Number.parseFloat(meta?.imdbRating);
  const year = Number.parseInt(
    String(meta?.releaseInfo || meta?.year || "").match(/\d{4}/)?.[0] || "0",
    10
  );
  return {
    rating: Number.isFinite(rating) ? rating : 0,
    year: Number.isFinite(year) ? year : 0,
  };
}

// Cinemeta carries no people, so actors come from TVMaze's keyless people
// search. Results are cached briefly: search now runs on every keystroke.
const PEOPLE_API = "https://api.tvmaze.com";
const peopleCache = new Map();

function birthYear(birthday) {
  const match = String(birthday || "").match(/\d{4}/);
  return match ? `b. ${match[0]}` : "";
}

async function searchPeople(query) {
  const key = query.trim().toLowerCase();
  if (!key) return [];
  const cached = peopleCache.get(key);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) return cached.data;

  const response = await fetch(
    `${PEOPLE_API}/search/people?q=${encodeURIComponent(query.trim())}`,
    requestOptions()
  );
  if (!response.ok) {
    throw new Error(`People search responded ${response.status}`);
  }
  const data = await response.json();
  const people = (Array.isArray(data) ? data : [])
    .map((entry) => entry?.person)
    .filter((person) => person?.name)
    .map((person) => ({
      id: `person-${person.id}`,
      name: person.name,
      image: person.image?.medium || person.image?.original || "",
      meta:
        [person.country?.name, birthYear(person.birthday)]
          .filter(Boolean)
          .join(" · ") || "Actor",
    }))
    .slice(0, 12);

  peopleCache.set(key, { time: Date.now(), data: people });
  return people;
}

export const catalog = {
  meta(type, id) {
    if (!id) return Promise.reject(new Error("A title id is required"));
    return request(`/meta/${type}/${encodeURIComponent(id)}.json`);
  },

  browse({ type, catalog: kind, genre }) {
    let path = `/catalog/${type}/${kind}`;
    if (genre) path += `/genre=${encodeURIComponent(genre)}`;
    return request(`${path}.json`);
  },

  // A shuffled mix of popular films and series for the rotating billboard.
  async spotlight(limit = 6) {
    const results = await Promise.allSettled([
      request("/catalog/movie/top.json"),
      request("/catalog/series/top.json"),
    ]);
    const pools = results
      .filter((result) => result.status === "fulfilled")
      .map((result) => result.value?.metas || []);
    if (!pools.length) throw new Error("Spotlight is unavailable");

    const picks = [];
    const seen = new Set();
    for (let offset = 6; offset < 48 && picks.length < limit; offset += 1) {
      for (const pool of pools) {
        const meta = pool[offset];
        if (!meta?.id || !meta?.name) continue;
        const key = `${meta.type || "movie"}-${meta.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        picks.push(meta);
        if (picks.length >= limit) break;
      }
    }
    return picks;
  },

  // Billboard picks for one type, used when the Movies or Shows tab is open.
  async featured(type, limit = 6) {
    const data = await request(`/catalog/${type}/top.json`);
    const picks = (data?.metas || [])
      .filter((meta) => meta?.id && meta?.name && (meta.background || meta.poster))
      .slice(0, 24);
    if (!picks.length) throw new Error("Nothing featured");
    // Shuffle so each visit to the tab opens on a different title.
    for (let i = picks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    return picks.slice(0, limit).map((meta) => ({ ...meta, type: meta.type || type }));
  },

  async trendingToday(limit = 10) {
    const results = await Promise.allSettled([
      request("/catalog/movie/top.json"),
      request("/catalog/series/top.json"),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      throw new Error("Trending is unavailable");
    }

    const seen = new Set();
    const metas = [];
    for (const result of results) {
      if (result.status !== "fulfilled") continue;
      for (const meta of result.value?.metas || []) {
        if (!meta?.id || !meta?.name) continue;
        const key = `${meta.type || "movie"}-${meta.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        metas.push(meta);
      }
    }

    return metas
      .map((meta) => ({ meta, ...scoreOf(meta) }))
      .sort((a, b) => b.rating - a.rating || b.year - a.year)
      .slice(0, limit)
      .map((entry) => entry.meta);
  },

  async related(meta, limit = 14) {
    const type = meta?.type === "series" ? "series" : "movie";
    const other = type === "series" ? "movie" : "series";
    const genres = Array.isArray(meta?.genres)
      ? [...new Set(meta.genres.filter(Boolean))].slice(0, 2)
      : [];

    const queries = [
      ...genres.map((genre) => ({ type, catalog: "top", genre })),
      { type, catalog: "top" },
      ...genres.map((genre) => ({ type: other, catalog: "top", genre })),
      { type: other, catalog: "top" },
    ];

    const results = await Promise.allSettled(
      queries.map((query) => catalog.browse(query))
    );
    if (results.every((result) => result.status === "rejected")) {
      throw new Error("More like this is unavailable");
    }

    const currentKey = `${type}-${String(meta?.id || meta?.imdb_id || "")}`;
    const seen = new Set([currentKey]);
    const pools = { [type]: [], [other]: [] };

    results.forEach((result, index) => {
      if (result.status !== "fulfilled") return;
      const pool = pools[queries[index].type];
      const metas = Array.isArray(result.value?.metas) ? result.value.metas : [];
      for (const item of metas) {
        if (!item?.id || !item?.name) continue;
        const key = `${item.type || queries[index].type}-${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pool.push(item);
      }
    });

    const picks = pools[type].slice(0, Math.ceil(limit * 0.75));
    picks.push(...pools[other].slice(0, limit - picks.length));
    if (picks.length < limit) {
      picks.push(...pools[type].slice(picks.length, limit));
    }
    return picks.slice(0, limit);
  },

  // Movies, shows and actors in one call. One source failing never empties
  // the whole page: the other rows still render.
  async search(query) {
    const term = query.trim();
    const encoded = encodeURIComponent(term);
    const results = await Promise.allSettled([
      request(`/catalog/movie/top/search=${encoded}.json`),
      request(`/catalog/series/top/search=${encoded}.json`),
      searchPeople(term),
    ]);
    if (results.every((result) => result.status === "rejected")) {
      throw new Error("Search is unavailable");
    }

    const titles = (result, type) => {
      if (result.status !== "fulfilled") return [];
      const seen = new Set();
      const metas = [];
      for (const meta of result.value?.metas || []) {
        if (!meta?.id || !meta?.name) continue;
        const key = `${meta.type || type}-${meta.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        metas.push(meta);
      }
      return metas;
    };

    return {
      movies: titles(results[0], "movie"),
      shows: titles(results[1], "series"),
      actors: results[2].status === "fulfilled" ? results[2].value : [],
    };
  },
};
