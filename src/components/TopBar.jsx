import { useEffect, useRef, useState } from "react";
import { GAMES_URL } from "../lib/constants.js";
import { FilmIcon, GamepadIcon, XIcon } from "./Icons.jsx";
import {
  BookmarkLineIcon,
  ChevronDownLine,
  SearchLineIcon,
  SettingsLineIcon,
  ShieldLineIcon,
  ShuffleLineIcon,
} from "./NavIcons.jsx";
import { triggerPanic, usePanicShortcut } from "./PanicButton.jsx";

// The top bar, in the games site's layout: network switcher on the left, the
// search field in the middle (with its "/" shortcut), quick actions and the
// panic button on the right. On phones the field folds into a search button.
export default function TopBar({
  wide,
  query,
  inputRef,
  onQueryChange,
  onSubmit,
  onClear,
  onExitSearch,
  onOpenSearch,
  onHome,
  onSurprise,
  surprising = false,
  onWatchlist,
  watchCount = 0,
  onSettings,
}) {
  const [brandOpen, setBrandOpen] = useState(false);
  const brandRef = useRef(null);
  const brandButtonRef = useRef(null);

  usePanicShortcut();

  useEffect(() => {
    if (!brandOpen) return undefined;
    const onPointerDown = (event) => {
      if (brandRef.current && !brandRef.current.contains(event.target)) {
        setBrandOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setBrandOpen(false);
      brandButtonRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [brandOpen]);

  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (query) onClear();
    else {
      onExitSearch?.();
      event.currentTarget.blur();
    }
  };

  return (
    <header className="topbar solid-panel">
      <div className="topbar-brand" ref={brandRef}>
        <button
          type="button"
          ref={brandButtonRef}
          className={`brand-pill${brandOpen ? " is-open" : ""}`}
          aria-expanded={brandOpen}
          aria-haspopup="menu"
          aria-controls="brand-menu"
          title="Switch between unblocked movies and games"
          onClick={() => setBrandOpen((open) => !open)}
        >
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">math_class<span className="brand-net"><span className="brand-sep">:</span>network</span></span>
          <ChevronDownLine className="brand-chev" />
        </button>

        {brandOpen ? (
          <div id="brand-menu" className="brand-menu solid-panel" role="menu" aria-label="math_class network">
            <a
              className="brand-menu-item is-current"
              href="/"
              role="menuitem"
              aria-current="page"
              onClick={(event) => {
                event.preventDefault();
                setBrandOpen(false);
                onHome?.();
              }}
            >
              <span className="brand-menu-icon"><FilmIcon /></span>
              <span>
                <strong>Unblocked movies</strong>
                <small>You're on the movies site</small>
              </span>
            </a>
            <a
              className="brand-menu-item"
              href={GAMES_URL}
              role="menuitem"
              target="_blank"
              rel="noreferrer"
              onClick={() => setBrandOpen(false)}
            >
              <span className="brand-menu-icon"><GamepadIcon /></span>
              <span>
                <strong>Unblocked games</strong>
                <small>Open math_games in a new tab</small>
              </span>
            </a>
          </div>
        ) : null}
      </div>

      {wide ? (
        <form
          className="topbar-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(query);
          }}
        >
          <label htmlFor="topbar-search-input" className="sr-only">
            Search movies, shows and actors
          </label>
          <SearchLineIcon className="topbar-search-icon" />
          <input
            id="topbar-search-input"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search movies, shows, actors"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query ? (
            <button
              type="button"
              className="topbar-search-clear"
              aria-label="Clear search"
              onClick={() => {
                onClear();
                inputRef?.current?.focus();
              }}
            >
              <XIcon />
            </button>
          ) : (
            <kbd className="topbar-kbd" aria-hidden="true">/</kbd>
          )}
        </form>
      ) : null}

      <div className="topbar-actions">
        {!wide ? (
          <button type="button" className="icon-btn" aria-label="Search" onClick={onOpenSearch}>
            <SearchLineIcon />
          </button>
        ) : null}
        <button
          type="button"
          className={`icon-btn${surprising ? " is-busy" : ""}`}
          aria-label="Surprise me: open a random popular title"
          title="Surprise me"
          onClick={onSurprise}
          disabled={surprising}
        >
          <ShuffleLineIcon />
        </button>
        {wide ? (
          <button
            type="button"
            className="icon-btn"
            aria-label={`Watchlist, ${watchCount} saved`}
            title="Watchlist"
            onClick={onWatchlist}
          >
            <BookmarkLineIcon />
            {watchCount > 0 ? <span className="icon-badge">{watchCount > 99 ? "99+" : watchCount}</span> : null}
          </button>
        ) : null}
        <button type="button" className="icon-btn" aria-label="Settings" title="Settings" onClick={onSettings}>
          <SettingsLineIcon />
        </button>
        <button
          type="button"
          className="icon-btn is-panic"
          title="Panic: press ] anywhere to leave this site instantly"
          aria-keyshortcuts="]"
          aria-label="Panic: leave this site"
          onClick={triggerPanic}
        >
          <ShieldLineIcon />
        </button>
      </div>
    </header>
  );
}
