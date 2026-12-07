import { FlameIcon } from "./NavIcons.jsx";
import { useEffect, useState } from "react";
import Facts from "./Facts.jsx";
import { BookmarkIcon, PlayIcon } from "./Icons.jsx";

export default function Hero({
  meta,
  status,
  index = 0,
  count = 0,
  onPlay,
  onDetails,
  onRetry,
  onHoverChange,
  saved = false,
  onToggleSave,
}) {
  const loading = status === "loading";
  // Backdrops are the big image; when one 404s fall back to the poster rather
  // than leaving the billboard as flat black.
  const images = [meta?.background, meta?.poster].filter(
    (value, position, list) => Boolean(value) && list.indexOf(value) === position
  );
  const [imageIndex, setImageIndex] = useState(0);
  const image = images[imageIndex];

  useEffect(() => {
    setImageIndex(0);
  }, [meta?.id]);

  return (
    <section
      className="billboard"
      aria-labelledby="hero-title"
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onFocus={() => onHoverChange?.(true)}
      onBlur={() => onHoverChange?.(false)}
    >
      <div className="billboard-media" aria-hidden="true">
        {image ? (
          <img
            key={image}
            src={image}
            alt=""
            width="1280"
            height="720"
            fetchPriority="high"
            decoding="async"
            onError={() => setImageIndex((value) => value + 1)}
          />
        ) : null}
      </div>
      <div className="billboard-scrim" aria-hidden="true" />

      {loading ? (
        <div className="billboard-body">
          <h1 id="hero-title" className="sr-only">
            Loading featured title
          </h1>
          <div className="billboard-loading" aria-hidden="true">
            <span className="sk-pill skeleton" />
            <span className="sk-title skeleton" />
            <span className="sk-facts skeleton" />
            <span className="sk-text skeleton" />
            <span className="sk-text skeleton is-short" />
            <span className="sk-buttons">
              <span className="sk-button skeleton" />
              <span className="sk-button skeleton" />
            </span>
          </div>
          <span className="sr-only" role="status">
            Loading featured title…
          </span>
        </div>
      ) : (
        <div className="billboard-body" key={meta?.id || "hero"}>
          <p className="hero-eyebrow">
            <FlameIcon className="hero-flame" />
            Editor's pick
            <span className="hero-kind">{meta?.type === "series" ? "Series" : "Film"}</span>
          </p>

          <h1 id="hero-title">{meta?.name || "Catalog unavailable"}</h1>

          <Facts meta={meta} />

          <p className="billboard-copy">
            {meta?.description ||
              (status === "error"
                ? "The catalog could not be reached. Check your connection and reload the page."
                : "")}
          </p>

          <div className="billboard-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!meta}
              onClick={() => onPlay(meta)}
            >
              <PlayIcon />
              Play
            </button>

            <button
              type="button"
              className="btn btn-quiet"
              disabled={!meta}
              onClick={() => onDetails(meta)}
            >
              Details
            </button>

            {onToggleSave ? (
              <button
                type="button"
                className={`btn btn-quiet btn-save${saved ? " is-saved" : ""}`}
                disabled={!meta}
                aria-pressed={saved}
                onClick={() => onToggleSave(meta)}
              >
                <BookmarkIcon filled={saved} />
                {saved ? "In Watchlist" : "Watchlist"}
              </button>
            ) : null}

            {status === "error" && onRetry ? (
              <button type="button" className="btn btn-quiet" onClick={onRetry}>
                Try again
              </button>
            ) : null}
          </div>

          {count > 1 ? (
            <div className="billboard-dots" aria-hidden="true">
              {Array.from({ length: count }, (_, dot) => (
                <span
                  key={dot}
                  className={dot === index ? "is-current" : ""}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
