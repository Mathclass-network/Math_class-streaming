import { useEffect, useRef, useState } from "react";
import { XIcon } from "./Icons.jsx";
import {
  BookmarkLineIcon,
  SearchLineIcon,
  SettingsLineIcon,
  ShieldLineIcon,
  ShuffleLineIcon,
} from "./NavIcons.jsx";
import { triggerPanic, usePanicShortcut } from "./PanicButton.jsx";
import { useIsWideScreen } from "../lib/useIsWideScreen.js";

// The top bar, same as the games site: the network's sites as round logo
// buttons on the left, search in the middle, actions and panic on the right.

// Same list and order as the games site's header.
const NETWORK_SITES = [
  {
    id: "games",
    label: "Unblocked games",
    href: "https://games.mathclass.uk",
    logo: "/images/network/games.svg",
    menu: [
      { label: "games.mathclass.uk", href: "https://games.mathclass.uk" },
      { label: "poly2.benlaunches.icu", href: "https://poly2.benlaunches.icu" },
      { label: "games.base31.org", href: "https://games.base31.org" },
    ],
  },
  {
    id: "movies",
    label: "Unblocked movies",
    href: "https://watch.benlaunches.icu",
    logo: "/images/network/movies.png",
    current: true,
    menu: [
      { label: "watch.benlaunches.icu", href: "https://watch.benlaunches.icu" },
      { label: "videos.mathclass.uk", href: "https://videos.mathclass.uk" },
    ],
  },
  { id: "chat", label: "Chat", href: "https://chat.mathclass.uk", logo: "/images/network/chat.svg" },
  {
    id: "proxy",
    label: "Web proxy",
    href: "https://browse.benlaunches.icu",
    logo: "/images/network/proxy.svg",
    menu: [
      { label: "browse.benlaunches.icu", href: "https://browse.benlaunches.icu", note: "v1 proxy" },
      { label: "studyorbit.benlaunches.icu", href: "https://studyorbit.benlaunches.icu", note: "v2 proxy" },
      { label: "browse.mathclass.uk", href: "https://browse.mathclass.uk", note: "v1 proxy" },
    ],
  },
  { id: "chatgpt", label: "ChatGPT", href: "https://chatgpt.benlaunches.icu", logo: "/images/network/chatgpt.svg" },
];

// One circle in the row. A site with mirrors opens its list on click; a
// single-address site is a plain link.
function NetworkSiteButton({ site }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const logo = <img src={site.logo} alt="" aria-hidden="true" draggable={false} />;

  if (!site.menu) {
    return (
      <a className="site-btn" href={site.href} target="_blank" rel="noreferrer" aria-label={site.label} title={site.label}>
        {logo}
      </a>
    );
  }

  return (
    <div className="site-wrap" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`site-btn${site.current ? " is-current" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-label={`${site.label} sites`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${site.label} sites`}
      >
        {logo}
      </button>
      {open ? (
        <div className="site-menu" role="menu" aria-label={`${site.label} sites`}>
          <p className="site-menu-title">{site.label}</p>
          {site.menu.map((item) => (
            <a
              key={item.href}
              role="menuitem"
              href={item.href}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
            >
              <span>{item.label}</span>
              {item.note ? <small>{item.note}</small> : null}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
export default function TopBar({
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
  usePanicShortcut();
  // Tablets in portrait still have room for the field; only phones fold it
  // away behind the search icon.
  const inlineSearch = useIsWideScreen("(min-width: 720px)");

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
      <nav className="topbar-sites" aria-label="math_class:network">
        {NETWORK_SITES.map((site) => (
          <NetworkSiteButton key={site.id} site={site} />
        ))}
      </nav>

      {inlineSearch ? (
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
        {!inlineSearch ? (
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
        {inlineSearch ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Watchlist"
            title="Watchlist"
            onClick={onWatchlist}
          >
            <BookmarkLineIcon />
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
