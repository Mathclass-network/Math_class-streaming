import { memo, useCallback, useState } from "react";
import { formatPosition, genresOf, hueOf, initials, yearOf } from "../lib/format.js";
import { progressRatio } from "../lib/progress.js";
import { saveCover } from "../lib/covers.js";
import { BookmarkIcon, PlayIcon } from "./Icons.jsx";

function Tile({
  meta,
  onOpen,
  metaText = "",
  progress = null,
  rank,
  saved = false,
  onToggleSave,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const year = yearOf(meta);
  const genre = genresOf(meta)[0] || (meta.type === "series" ? "Series" : "Film");
  const label = `Play ${meta?.name || "title"}${year ? ` (${year})` : ""}`;
  const watched = progressRatio(progress);
  const resumeLabel = progress?.position
    ? ` · ${formatPosition(progress.position)} watched`
    : "";

  const handleImageLoad = useCallback(() => {
    if (meta?.poster) {
      saveCover(meta.poster);
    }
  }, [meta?.poster]);

  const handleImageError = useCallback(() => {
    setImageFailed(true);
  }, []);

  // A soft 3D tilt that follows the mouse (not touch), with a glare that
  // tracks the pointer. Written straight to CSS variables to skip re-renders.
  const handlePointerMove = useCallback((event) => {
    if (event.pointerType !== "mouse") return;
    if (document.documentElement.dataset.motion === "reduced") return;
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty("--rx", `${(-y * 9).toFixed(2)}deg`);
    node.style.setProperty("--ry", `${(x * 11).toFixed(2)}deg`);
    node.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
    node.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
  }, []);

  const handlePointerLeave = useCallback((event) => {
    const node = event.currentTarget;
    node.style.removeProperty("--rx");
    node.style.removeProperty("--ry");
  }, []);

  return (
    <article className={`tile${rank ? " is-ranked" : ""}`}>
      <div
        className="tile-art"
        style={{ "--h": hueOf(meta?.id) }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <button
          type="button"
          className="tile-open"
          onClick={() => onOpen(meta, true)}
          aria-label={`${label}${resumeLabel}`}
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

        {onToggleSave ? (
          <button
            type="button"
            className={`tile-save${saved ? " is-saved" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              onToggleSave(meta);
            }}
            aria-pressed={saved}
            aria-label={`${saved ? "Remove" : "Add"} ${meta?.name || "title"} ${
              saved ? "from" : "to"
            } Watchlist`}
            title={saved ? "Remove from Watchlist" : "Add to Watchlist"}
          >
            <BookmarkIcon filled={saved} />
          </button>
        ) : null}

        {rank ? (
          <span className="tile-rank" aria-hidden="true">
            {rank}
          </span>
        ) : null}

        {watched > 0.004 ? (
          <span
            className={`tile-progress${watched >= 0.96 ? " is-done" : ""}`}
            aria-hidden="true"
          >
            <span style={{ width: `${Math.min(100, watched * 100)}%` }} />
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
