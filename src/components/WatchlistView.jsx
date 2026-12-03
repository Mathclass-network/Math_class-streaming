import AdBreak from "./AdBreak.jsx";
import { BookmarkIcon } from "./Icons.jsx";
import Tile from "./Tile.jsx";

function Group({ title, items, onOpen, onToggleSave, progressFor }) {
  if (!items.length) return null;
  return (
    <section className="watchlist-group">
      <div className="watchlist-group-head">
        <h2>{title}</h2>
        <span className="watchlist-count">{items.length}</span>
      </div>
      <div className="watchlist-grid">
        {items.map((meta) => (
          <Tile
            key={`${meta.type || "movie"}-${meta.id}`}
            meta={meta}
            onOpen={onOpen}
            progress={progressFor?.(meta) || null}
            saved
            onToggleSave={onToggleSave}
          />
        ))}
      </div>
    </section>
  );
}

export default function WatchlistView({
  items,
  onOpen,
  onToggleSave,
  onBrowse,
  progressFor,
}) {
  const movies = items.filter((meta) => (meta.type || "movie") !== "series");
  const shows = items.filter((meta) => meta.type === "series");

  return (
    <main id="main" className="watchlist view-enter">
      <header className="page-head watchlist-head glass-panel">
        <div>
          <p className="eyebrow">Watchlist</p>
          <h1>Saved for later</h1>
          <p className="page-sub">
            {items.length
              ? `${movies.length} movie${movies.length === 1 ? "" : "s"} · ${
                  shows.length
                } show${shows.length === 1 ? "" : "s"} · stored on this device`
              : "Movies and shows you save live here, stored on this device."}
          </p>
        </div>
      </header>

      {items.length ? (
        <>
          <Group
            title="Movies"
            items={movies}
            onOpen={onOpen}
            onToggleSave={onToggleSave}
            progressFor={progressFor}
          />
          <Group
            title="Shows"
            items={shows}
            onOpen={onOpen}
            onToggleSave={onToggleSave}
            progressFor={progressFor}
          />
        </>
      ) : (
        <div className="watchlist-empty glass-panel">
          <span className="watchlist-empty-icon" aria-hidden="true">
            <BookmarkIcon />
          </span>
          <h2>Nothing saved yet</h2>
          <p>
            Tap the bookmark on any poster, or Watchlist on the billboard and in
            the player, to keep a movie or show here.
          </p>
          <button type="button" className="btn btn-primary" onClick={onBrowse}>
            Find something to watch
          </button>
        </div>
      )}

      <AdBreak />
    </main>
  );
}
