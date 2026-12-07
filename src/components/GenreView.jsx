import { useEffect, useMemo, useState } from "react";
import { catalog } from "../lib/catalog.js";
import { genreById } from "../lib/genres.js";
import AdBreak from "./AdBreak.jsx";
import Tile from "./Tile.jsx";

const STEP = 24;
const SORTS = [
  { id: "popular", label: "Popular" },
  { id: "rating", label: "Top rated" },
  { id: "newest", label: "Newest" },
];

const ratingOf = (meta) => Number.parseFloat(meta?.imdbRating) || 0;
const yearNum = (meta) => Number.parseInt(String(meta?.releaseInfo || meta?.year || ""), 10) || 0;

// One genre, as a poster grid: switch between films and series, sort, and
// keep loading more. Loads both types up front so the counts are honest.
export default function GenreView({ genre, onOpen, isSaved, onToggleSave, progressFor }) {
  const info = genreById(genre);
  const [type, setType] = useState("movie");
  const [sort, setSort] = useState("popular");
  const [count, setCount] = useState(STEP);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState({ status: "loading", movie: [], series: [] });

  useEffect(() => {
    let alive = true;
    setData({ status: "loading", movie: [], series: [] });
    setCount(STEP);
    Promise.allSettled([
      catalog.browse({ type: "movie", catalog: "top", genre }),
      catalog.browse({ type: "series", catalog: "top", genre }),
    ]).then(([movies, series]) => {
      if (!alive) return;
      const clean = (result) =>
        result.status === "fulfilled"
          ? (result.value?.metas || []).filter((meta) => meta?.id && meta?.name)
          : [];
      const next = { movie: clean(movies), series: clean(series) };
      const failed = movies.status === "rejected" && series.status === "rejected";
      setData({ status: failed ? "error" : "ready", ...next });
      if (!next.movie.length && next.series.length) setType("series");
    });
    return () => {
      alive = false;
    };
  }, [genre, attempt]);

  useEffect(() => setCount(STEP), [type, sort]);

  const items = useMemo(() => {
    const pool = [...(data[type] || [])];
    if (sort === "rating") pool.sort((a, b) => ratingOf(b) - ratingOf(a));
    if (sort === "newest") pool.sort((a, b) => yearNum(b) - yearNum(a));
    return pool;
  }, [data, type, sort]);

  const visible = items.slice(0, count);

  return (
    <main id="main" className="genre-view view-enter">
      <header className="genre-head" style={{ "--gh": info?.hue ?? 45 }}>
        <span className="genre-badge" aria-hidden="true">
          {info?.icon ? <info.icon /> : null}
        </span>
        <div className="genre-head-copy">
          <p className="eyebrow">Genre</p>
          <h1>{info?.label || genre}</h1>
          <p className="page-sub">
            {data.status === "loading"
              ? "Loading titles…"
              : `${data.movie.length} films · ${data.series.length} series`}
          </p>
        </div>
      </header>

      <div className="genre-controls">
        <div className="segmented" role="tablist" aria-label="Type">
          {[
            ["movie", "Films", data.movie.length],
            ["series", "Series", data.series.length],
          ].map(([id, label, n]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={type === id}
              className={type === id ? "is-active" : ""}
              onClick={() => setType(id)}
            >
              {label}
              {data.status === "ready" ? <span className="seg-count">{n}</span> : null}
            </button>
          ))}
        </div>
        <div className="chip-row" role="group" aria-label="Sort">
          {SORTS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`chip${sort === option.id ? " is-active" : ""}`}
              aria-pressed={sort === option.id}
              onClick={() => setSort(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {data.status === "loading" ? (
        <div className="poster-grid" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <div className="tile is-skeleton" key={index}>
              <span className="tile-art skeleton" />
              <span className="sk-line skeleton" />
              <span className="sk-line short skeleton" />
            </div>
          ))}
        </div>
      ) : null}

      {data.status === "error" ? (
        <div className="empty-card">
          <h2>This genre could not load</h2>
          <p>Check your connection, then try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : null}

      {data.status === "ready" && !items.length ? (
        <div className="empty-card">
          <h2>No {type === "series" ? "series" : "films"} here yet</h2>
          <p>Try the other tab, or pick another genre.</p>
        </div>
      ) : null}

      {data.status === "ready" && items.length ? (
        <>
          <div className="poster-grid">
            {visible.map((meta) => (
              <Tile
                key={`${meta.type || type}-${meta.id}`}
                meta={meta}
                onOpen={onOpen}
                progress={progressFor?.(meta) || null}
                saved={isSaved ? isSaved(meta) : false}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
          {count < items.length ? (
            <div className="load-more">
              <button type="button" className="btn btn-quiet" onClick={() => setCount((n) => n + STEP)}>
                Show more
                <span className="seg-count">{items.length - count}</span>
              </button>
            </div>
          ) : null}
          <AdBreak />
        </>
      ) : null}
    </main>
  );
}
