import { memo, useCallback, useState } from "react";
import { genresOf, hueOf, initials, yearOf } from "../lib/format.js";
import { saveCover } from "../lib/covers.js";
import { PlayIcon } from "./Icons.jsx";

function Tile({
  meta,
  onOpen,
  metaText = "",
  rank,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const year = yearOf(meta);
  const genre = genresOf(meta)[0] || (meta.type === "series" ? "Series" : "Film");
  const label = `Play ${meta?.name || "title"}${year ? ` (${year})` : ""}`;

  const handleImageLoad = useCallback(() => {
    if (meta?.poster) {
      saveCover(meta.poster);
    }
  }, [meta?.poster]);

  const handleImageError = useCallback(() => {
    setImageFailed(true);
  }, []);

  return (
    <article className={`tile${rank ? " is-ranked" : ""}`}>
      <div className="tile-art" style={{ "--h": hueOf(meta?.id) }}>
        <button
          type="button"
          className="tile-open"
          onClick={() => onOpen(meta, true)}
          aria-label={label}
        >
          <span className="tile-initials" aria-hidden="true">
            {initials(meta?.name)}
          </span>
          {meta?.poster && !imageFailed ? (
            <img
              src={meta.poster}
              alt=""
              width="300"
              height="450"
              loading="lazy"
              decoding="async"
              onLoad={handleImageLoad}
              onError={handleImageError}
            />
          ) : null}
          <span className="tile-play" aria-hidden="true">
            <PlayIcon />
          </span>
        </button>

        {rank ? (
          <span className="tile-rank" aria-hidden="true">
            {rank}
          </span>
        ) : null}
      </div>

      <button
        type="button"
        className="tile-info"
        onClick={() => onOpen(meta, true)}
        tabIndex={-1}
      >
        <span className="tile-title">{meta?.name}</span>
        <span className="tile-meta">
          {metaText ? (
            <span>{metaText}</span>
          ) : (
            <>
              {year ? <span>{year}</span> : null}
              {genre ? <span>{genre}</span> : null}
            </>
          )}
        </span>
      </button>
    </article>
  );
}

export default memo(Tile);
