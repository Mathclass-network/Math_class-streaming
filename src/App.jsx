import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import AdBreak from "./components/AdBreak.jsx";
import AdGate from "./components/AdGate.jsx";
import AdNet from "./components/AdNet.jsx";
import TopBar from "./components/TopBar.jsx";
import SideNav, { MobileTabs } from "./components/SideNav.jsx";
import GenreView from "./components/GenreView.jsx";
import { useIsWideScreen } from "./lib/useIsWideScreen.js";
import WordmarkFooter from "./components/WordmarkFooter.jsx";
import Hero from "./components/Hero.jsx";
import SearchView from "./components/SearchView.jsx";
import Portal from "./components/Portal.jsx";
import SettingsModal from "./components/SettingsModal.jsx";
import Shelf from "./components/Shelf.jsx";
import TopTen from "./components/TopTen.jsx";
import WatchlistView from "./components/WatchlistView.jsx";
import { BookmarkIcon } from "./components/Icons.jsx";
import { openAdTab, shouldOpenAdTab } from "./lib/adclicks.js";
import { catalog } from "./lib/catalog.js";
import { CHAT_URL, GAMES_URL, HERO, ROWS } from "./lib/constants.js";
import { relativeTime } from "./lib/format.js";
import { GENRES } from "./lib/genres.js";
import { readHistory, recordHistory, writeHistory } from "./lib/history.js";
import { parseTitlePath, titlePath } from "./lib/routes.js";
import {
  clearProgress as clearAllProgress,
  readProgress,
} from "./lib/progress.js";
import {
  applySettings,
  readSettings,
  writeSettings,
} from "./lib/settings.js";
import {
  isSaved as isInWatchlist,
  readWatchlist,
  toggleWatchlist,
} from "./lib/watchlist.js";

// The player is only needed once a title opens; keep it out of the first load.
const PlayerView = lazy(() => import("./components/PlayerView.jsx"));

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function App() {
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState("browse");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState(null);
  const [player, setPlayer] = useState(null);
  // A clicked title waits behind the ad gate until the viewer continues.
  const [gate, setGate] = useState(null);
  const [hero, setHero] = useState({
    status: "loading",
    meta: null,
    pool: [],
  });
  const [heroAttempt, setHeroAttempt] = useState(0);
  const [recent, setRecent] = useState(readHistory);
  const [watchlist, setWatchlist] = useState(readWatchlist);
  const [progress, setProgress] = useState(readProgress);
  const [settings, setSettings] = useState(readSettings);
  const [toast, setToast] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(
    () => window.__pwaInstallPrompt || null
  );
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchFocus, setSearchFocus] = useState(0);
  const [genre, setGenre] = useState(null);
  const [surprising, setSurprising] = useState(false);
  const [sideCollapsed, setSideCollapsed] = useState(() => {
    try {
      return localStorage.getItem("mcn_side_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const topSearchRef = useRef(null);
  const wideScreen = useIsWideScreen();
  const searchToken = useRef(0);
  const searchTimer = useRef(0);
  const toastTimer = useRef(0);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(searchTimer.current);
    },
    []
  );

  const leaveTitle = useCallback(() => {
    document.title = "math_class:network";
    if (window.location.pathname !== "/") {
      window.history.pushState(null, "", "/");
    }
  }, []);

  useEffect(() => {
    applySettings(settings);
    writeSettings(settings);
  }, [settings]);

  useEffect(() => {
    const onPrompt = () => setInstallPrompt(window.__pwaInstallPrompt || null);
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("mcn:install-available", onPrompt);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("mcn:install-available", onPrompt);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // The billboard cycles through a small mixed pool of films and series.
  useEffect(() => {
    let alive = true;
    setHero({ status: "loading", meta: null, pool: [] });
    // Movies and Shows get their own billboard; Home mixes both.
    (filter === "all" ? catalog.spotlight(6) : catalog.featured(filter, 6))
      .then((metas) => {
        if (!alive) return;
        const pool = (metas || []).filter((meta) => meta?.id && meta?.name);
        if (!pool.length) throw new Error("No featured titles");
        setHero({ status: "ready", meta: pool[0], pool });
      })
      .catch(async () => {
        try {
          const { meta } = await catalog.meta(HERO.type, HERO.id);
          if (!alive) return;
          setHero(
            meta?.id
              ? { status: "ready", meta, pool: [meta] }
              : { status: "error", meta: null, pool: [] }
          );
        } catch {
          if (alive) setHero({ status: "error", meta: null, pool: [] });
        }
      });
    return () => {
      alive = false;
    };
  }, [heroAttempt, filter]);

  // A viewer who asked for less motion should not have the billboard sliding to
  // the next title, and nothing needs to rotate while a player covers it.
  const heroRotating = !settings.reduceMotion && !player;

  useEffect(() => {
    if (!heroRotating || hero.pool.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setHero((prev) => {
        if (prev.pool.length < 2) return prev;
        const index = prev.pool.findIndex(
          (item) => item.id === prev.meta?.id
        );
        const next = prev.pool[(index + 1) % prev.pool.length];
        return next ? { ...prev, meta: next } : prev;
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [hero.pool, heroRotating]);

  // Warm the player chunk while the browser is idle so opening a title is instant.
  useEffect(() => {
    const warm = () => import("./components/PlayerView.jsx").catch(() => {});
    if (window.requestIdleCallback) {
      const idle = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback?.(idle);
    }
    const timer = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || !player) return;
      // Settings is a modal: Escape closes it, it must not also drop the player.
      if (document.querySelector('[aria-modal="true"]')) return;
      setPlayer(null);
      leaveTitle();
      window.scrollTo(0, 0);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [player, leaveTitle]);

  const autoplayRef = useRef(settings.autoplay);
  useEffect(() => {
    autoplayRef.current = settings.autoplay;
  }, [settings.autoplay]);

  const playNow = useCallback((meta, autoplay = true) => {
    if (!meta) return;
    window.clearTimeout(searchTimer.current);
    setRecent(recordHistory(meta));
    setPlayer({ meta, autoplay: Boolean(autoplay) && autoplayRef.current });
    setSearch(null);
    setView("browse");
    setInput("");
    const path = titlePath(meta);
    if (window.location.pathname !== path) {
      window.history.pushState({ title: meta.id }, "", path);
    }
    document.title = `${meta.name} — math_class:network`;
    window.scrollTo(0, 0);
  }, []);

  // Every click on a show opens the ad first (with the BidVertiser banner);
  // continuing plays it. Every second click also opens the sponsor's smart
  // link in a new tab. The call has to stay
  // inside the click handler or the browser blocks the tab.
  const openPlayer = useCallback((meta, autoplay = true) => {
    if (!meta) return;
    if (shouldOpenAdTab()) openAdTab();
    setGate({ meta, autoplay });
  }, []);

  const continueToVideo = useCallback(() => {
    if (!gate) return;
    const pending = gate;
    setGate(null);
    playNow(pending.meta, pending.autoplay);
  }, [gate, playNow]);

  const dismissGate = useCallback(() => setGate(null), []);

  const closePlayer = useCallback(() => {
    setPlayer(null);
    leaveTitle();
    window.scrollTo(0, 0);
  }, [leaveTitle]);

  const clearSearch = useCallback(() => {
    window.clearTimeout(searchTimer.current);
    searchToken.current += 1;
    setSearch(null);
    setInput("");
    window.history.replaceState(null, "", "/");
    document.title = "math_class:network";
    window.scrollTo(0, 0);
  }, []);

  const goHome = useCallback(() => {
    setPlayer(null);
    leaveTitle();
    setView("browse");
    setGenre(null);
    clearSearch();
    setFilter("all");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [clearSearch, leaveTitle]);

  const showWatchlist = useCallback(() => {
    setPlayer(null);
    leaveTitle();
    setGenre(null);
    setView("watchlist");
    clearSearch();
    window.scrollTo(0, 0);
  }, [clearSearch, leaveTitle]);

  const browse = useCallback(() => {
    setView("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const saved = useCallback(
    (meta) => isInWatchlist(watchlist, meta),
    [watchlist]
  );

  const toggleSave = useCallback(
    (meta) => {
      if (!meta) return;
      const next = toggleWatchlist(watchlist, meta);
      setWatchlist(next);
      const nowSaved = isInWatchlist(next, meta);
      notify(
        nowSaved
          ? `Added “${meta.name}” to Watchlist`
          : `Removed “${meta.name}” from Watchlist`
      );
    },
    [notify, watchlist]
  );

  const progressFor = useCallback(
    (meta) => {
      if (!meta) return null;
      const base = `${meta.type || "movie"}-${meta.id || meta.imdb_id || ""}`;
      const direct = progress[base];
      if (direct) return direct;
      let best = null;
      for (const [key, entry] of Object.entries(progress)) {
        if (!key.startsWith(`${base}-s`)) continue;
        if (!best || (entry.updatedAt || 0) > (best.updatedAt || 0)) {
          best = entry;
        }
      }
      return best;
    },
    [progress]
  );

  const refreshProgress = useCallback(() => {
    setProgress(readProgress());
  }, []);

  const retryHero = useCallback(() => setHeroAttempt((value) => value + 1), []);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetProgress = useCallback(() => {
    if (!window.confirm("Reset every saved playback position?")) return;
    clearAllProgress();
    setProgress({});
    notify("Playback progress cleared");
  }, [notify]);

  const installApp = useCallback(async () => {
    const prompt = window.__pwaInstallPrompt;
    if (!prompt) {
      notify("Use your browser's Install app menu");
      return;
    }
    try {
      prompt.prompt();
      const choice = await prompt.userChoice;
      window.__pwaInstallPrompt = null;
      setInstallPrompt(null);
      notify(
        choice?.outcome === "accepted"
          ? "Installing math_class:network…"
          : "Install dismissed"
      );
    } catch {
      notify("This browser can't install the app right now.");
    }
  }, [notify]);

  const runSearch = useCallback(
    async (raw) => {
      const query = String(raw || "").trim();
      if (!query) {
        clearSearch();
        return;
      }

      setPlayer(null);
      setView("search");
      // Keep whatever the viewer typed verbatim: trimming the live input would
      // swallow the space between two words while they are still typing.
      setInput((prev) => (prev.trim() === query ? prev : query));
      // Keep the previous rows on screen while the next search is in flight,
      // so typing does not flash the shelves empty on every key.
      setSearch((prev) => ({
        query,
        status: "loading",
        movies: prev?.movies || [],
        shows: prev?.shows || [],
        actors: prev?.actors || [],
        message: "Searching…",
      }));
      // A search always lives at the root: searching from a title page used to
      // leave that title's URL behind, so a reload reopened the player.
      const path = `/?q=${encodeURIComponent(query)}`;
      if (`${window.location.pathname}${window.location.search}` !== path) {
        window.history.replaceState(null, "", path);
      }
      document.title = `Search: ${query} — math_class:network`;
      window.scrollTo(0, 0);

      const token = searchToken.current + 1;
      searchToken.current = token;
      try {
        const found = await catalog.search(query);
        if (token !== searchToken.current) return;
        const movies = (found.movies || []).slice(0, 24);
        const shows = (found.shows || []).slice(0, 24);
        const actors = (found.actors || []).slice(0, 12);
        const total = movies.length + shows.length + actors.length;
        setSearch({
          query,
          status: total ? "ready" : "empty",
          movies,
          shows,
          actors,
          message: total
            ? `${plural(actors.length, "actor")} · ${plural(
                movies.length,
                "movie"
              )} · ${plural(shows.length, "show")}`
            : "No matches.",
        });
      } catch {
        if (token !== searchToken.current) return;
        setSearch({
          query,
          status: "error",
          movies: [],
          shows: [],
          actors: [],
          message: "Search is unavailable right now.",
        });
      }
    },
    [clearSearch]
  );

  // Enter (and retry) run at once; typing runs on every key after a short pause.
  const submitSearch = useCallback(
    (raw) => {
      window.clearTimeout(searchTimer.current);
      return runSearch(raw);
    },
    [runSearch]
  );

  const handleQueryChange = useCallback(
    (value) => {
      setInput(value);
      if (value.trim()) {
        if (player) {
          setPlayer(null);
          leaveTitle();
        }
        setView("search");
      }
      window.clearTimeout(searchTimer.current);
      searchTimer.current = window.setTimeout(() => runSearch(value), 280);
    },
    [leaveTitle, player, runSearch]
  );

  // "Surprise me": a random popular title, through the same ad gate as any
  // other click. The ad-tab check runs before the await so the browser still
  // treats it as part of the click.
  const surprise = useCallback(async () => {
    if (surprising) return;
    if (shouldOpenAdTab()) openAdTab();
    setSurprising(true);
    const type = filter === "series" ? "series" : filter === "movie" ? "movie" : Math.random() < 0.6 ? "movie" : "series";
    const def = genre
      ? { type, catalog: "top", genre }
      : { type, catalog: "top" };
    try {
      const data = await catalog.browse(def);
      const metas = (data?.metas || []).filter((meta) => meta?.id && meta?.name);
      if (metas.length) {
        const pick = metas[Math.floor(Math.random() * Math.min(metas.length, 60))];
        setGate({ meta: pick, autoplay: true });
      } else {
        notify("Could not pick a title just now. Try again in a moment.");
      }
    } catch {
      notify("Could not pick a title just now. Try again in a moment.");
    } finally {
      setSurprising(false);
    }
  }, [filter, genre, notify, surprising]);

  const openGenre = useCallback(
    (id) => {
      setPlayer(null);
      leaveTitle();
      clearSearch();
      setGenre(id);
      setView("genre");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [clearSearch, leaveTitle]
  );

  const toggleSide = useCallback(() => {
    setSideCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem("mcn_side_collapsed", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  const applyLocation = useCallback(async () => {
    const parsed = parseTitlePath(window.location.pathname);
    if (!parsed) {
      setPlayer(null);
      document.title = "math_class:network";
      const query = new URLSearchParams(window.location.search).get("q");
      if (query) {
        setView("search");
        submitSearch(query);
      }
      else setSearch(null);
      return;
    }

    setSearch(null);
    setView((current) => (current === "search" ? "browse" : current));
    setInput("");
    try {
      const meta = (await catalog.meta(parsed.type, parsed.id)).meta;
      if (!meta?.id) throw new Error("Missing title");
      setRecent(recordHistory(meta));
      setPlayer({ meta, autoplay: autoplayRef.current });
      document.title = `${meta.name} — math_class:network`;
    } catch {
      window.history.replaceState(null, "", "/");
      setPlayer(null);
      document.title = "math_class:network";
      notify("That link does not match a title");
    }
  }, [notify, submitSearch]);

  useEffect(() => {
    applyLocation();
    const onPopState = () => applyLocation();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [applyLocation]);

  // Search tab (and the "/" key): a page that is just a search bar.
  const openSearch = useCallback(() => {
    setPlayer(null);
    leaveTitle();
    setGenre(null);
    setView("search");
    setSearchFocus((n) => n + 1);
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => topSearchRef.current?.focus());
  }, [leaveTitle]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      if (topSearchRef.current) {
        topSearchRef.current.focus();
        topSearchRef.current.select();
      } else openSearch();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSearch]);

  // Movies / Shows tabs: close whatever is open and show that type's rows.
  const goFilter = useCallback(
    (next) => {
      setPlayer(null);
      leaveTitle();
      clearSearch();
      setGenre(null);
      setView("browse");
      setFilter(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [clearSearch, leaveTitle]
  );

  const handleNav = useCallback(
    (id) => {
      if (id === "home") goHome();
      else if (id === "movies") goFilter("movie");
      else if (id === "shows") goFilter("series");
      else if (id === "watchlist") showWatchlist();
      else if (id === "search") openSearch();
      else if (id === "continue") {
        goHome();
        window.setTimeout(() => {
          const row = document.getElementById("recent-row");
          if (row) row.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 120);
      }
      else if (id === "settings") setSettingsOpen(true);
    },
    [goFilter, goHome, openSearch, showWatchlist]
  );

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const activeNav = settingsOpen
    ? "settings"
    : !player && (view === "search" || search)
      ? "search"
      : !player && view === "genre" && genre
      ? "genre"
      : !player && view === "watchlist"
        ? "watchlist"
      : !player && view === "browse" && filter === "movie"
        ? "movies"
        : !player && view === "browse" && filter === "series"
          ? "shows"
          : "home";

  const changeFilter = (next) => {
    if (search) clearSearch();
    setView("browse");
    setFilter(next);
  };

  const clearRecent = () => {
    if (!window.confirm("Clear your recently watched list?")) return;
    writeHistory([]);
    setRecent([]);
  };

  const visibleRows =
    filter === "all" ? ROWS : ROWS.filter((row) => row.type === filter);

  const heroIndex = hero.meta
    ? hero.pool.findIndex((item) => item.id === hero.meta.id)
    : 0;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <TopBar
        wide={wideScreen}
        query={input}
        inputRef={topSearchRef}
        onQueryChange={handleQueryChange}
        onSubmit={submitSearch}
        onClear={clearSearch}
        onExitSearch={view === "search" && !search ? goHome : undefined}
        onOpenSearch={openSearch}
        onHome={goHome}
        onSurprise={surprise}
        surprising={surprising}
        onWatchlist={showWatchlist}
        watchCount={watchlist.length}
        onSettings={openSettings}
      />

      <div className={`app-shell${wideScreen ? " has-side" : ""}${sideCollapsed ? " is-collapsed" : ""}`}>
      {wideScreen ? (
        <SideNav
          active={activeNav}
          genre={!player && view === "genre" ? genre : null}
          collapsed={sideCollapsed}
          onToggleCollapsed={toggleSide}
          onSelect={handleNav}
          onGenre={openGenre}
          watchCount={watchlist.length}
          recentCount={recent.length}
        />
      ) : null}
      <div className="app-main">
      {player ? (
        <Suspense
          fallback={
            <main id="main" className="player">
              <p className="route-loading" role="status">
                Loading player…
              </p>
            </main>
          }
        >
          <PlayerView
            meta={player.meta}
            autoplay={player.autoplay}
            onBack={closePlayer}
            saved={saved(player.meta)}
            onToggleSave={toggleSave}
            settings={settings}
            onProgressSaved={refreshProgress}
            onPickSource={(id) => updateSetting("source", id)}
            onOpen={openPlayer}
            progressFor={progressFor}
          />
        </Suspense>
      ) : view === "search" || search ? (
        <SearchView
          query={input}
          search={search}
          focusKey={searchFocus}
          onQueryChange={handleQueryChange}
          onSubmit={submitSearch}
          onClear={clearSearch}
          onExit={goHome}
          onOpen={openPlayer}
          onRetry={() => search && submitSearch(search.query)}
          isSaved={saved}
          onToggleSave={toggleSave}
          progressFor={progressFor}
          hideBar={wideScreen}
        />
      ) : view === "watchlist" ? (
        <WatchlistView
          items={watchlist}
          onOpen={openPlayer}
          onToggleSave={toggleSave}
          onBrowse={goHome}
          progressFor={progressFor}
        />
      ) : view === "genre" && genre ? (
        <GenreView
          genre={genre}
          onOpen={openPlayer}
          isSaved={saved}
          onToggleSave={toggleSave}
          progressFor={progressFor}
        />
      ) : (
        <main id="main" className="browse-view view-enter">
          <div className="panel-head">
            <h1 className="panel-title">
              <strong>{filter === "movie" ? "Movies" : filter === "series" ? "Shows" : "Home"}</strong>
              <span>
                {filter === "movie"
                  ? "Films from every genre, ready to play"
                  : filter === "series"
                    ? "Series with every season and episode"
                    : "Movies and shows, free and unblocked"}
              </span>
            </h1>
            <div className="segmented" role="tablist" aria-label="Show">
              {[
                ["all", "All"],
                ["movie", "Movies"],
                ["series", "Shows"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={filter === id}
                  className={filter === id ? "is-active" : ""}
                  onClick={() => goFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {!wideScreen ? (
            <div className="genre-chips" role="group" aria-label="Genres">
              {GENRES.map((item) => (
                <button key={item.id} type="button" className="chip" onClick={() => openGenre(item.id)}>
                  <item.icon />
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
          <Hero
            meta={hero.meta}
            status={hero.status}
            index={heroIndex}
            count={hero.pool.length}
            onPlay={(meta) => openPlayer(meta, true)}
            onDetails={(meta) => openPlayer(meta, false)}
            onRetry={retryHero}
            saved={saved(hero.meta)}
            onToggleSave={toggleSave}
          />
          <div className="rows">
            {filter === "all" ? (
              <TopTen
                index={0}
                onOpen={openPlayer}
                isSaved={saved}
                onToggleSave={toggleSave}
                progressFor={progressFor}
              />
            ) : null}

            {filter === "all" ? <AdBreak /> : null}

            {filter === "all" && recent.length > 0 ? (
              <div id="recent-row" className="anchor-row">
              <Shelf
                title="Recently watched"
                items={recent}
                onOpen={openPlayer}
                isSaved={saved}
                onToggleSave={toggleSave}
                progressFor={progressFor}
                index={1}
                metaText={(item) => `Watched ${relativeTime(item.watchedAt)}`}
                action={
                  <button
                    type="button"
                    className="row-clear"
                    onClick={clearRecent}
                  >
                    Clear history
                  </button>
                }
              />
              </div>
            ) : null}

            {visibleRows.map((row, index) => (
              <Fragment key={row.key}>
                <Shelf
                  title={row.title}
                  note={row.note}
                  def={row}
                  onOpen={openPlayer}
                  isSaved={saved}
                  onToggleSave={toggleSave}
                  progressFor={progressFor}
                  index={index + (filter === "all" ? 2 : 1)}
                />
                {(index + 1) % 2 === 0 ? <AdBreak /> : null}
              </Fragment>
            ))}

            <AdBreak />
          </div>
        </main>
      )}

      <AdNet />

      <WordmarkFooter
        name="math_class:network"
        legalName="math_class network"
        year={2026}
        description="Movies and shows with instant playback, part of the math_class unblocked games network."
        columns={[
          {
            title: "Network",
            links: [
              { label: "Unblocked games", href: GAMES_URL },
              { label: "Home", href: "https://mathclasshome.vercel.app" },
              { label: "Chat", href: CHAT_URL },
              { label: "YouTube", href: "https://math-class-yt.vercel.app" },
            ],
          },
          {
            title: "Sources",
            links: [
              { label: "Cinemeta", href: "https://v3-cinemeta.strem.io" },
              { label: "VidFast", href: "https://vidfast.pro" },
              { label: "VidSrc.cc", href: "https://vidsrc.cc" },
              { label: "2Embed", href: "https://2embed.cc" },
              {
                label: "Source on GitHub",
                href: "https://github.com/NOTAM-bobk/math_class-streaming",
              },
            ],
          },
        ]}
        credit={{ label: "mathclass.uk", href: "https://mathclass.uk" }}
      />
      </div>
      </div>

      {!wideScreen ? <MobileTabs active={activeNav} onSelect={handleNav} /> : null}

      <Portal>
        {settingsOpen ? (
          <SettingsModal
            isOpen
            onClose={closeSettings}
            filter={filter}
            onFilter={changeFilter}
            recentCount={recent.length}
            onClearRecent={clearRecent}
            settings={settings}
            onUpdateSetting={updateSetting}
            progressCount={Object.keys(progress).length}
            onClearProgress={resetProgress}
            installAvailable={Boolean(installPrompt)}
            installed={installed}
            onInstall={installApp}
          />
        ) : null}
      </Portal>

      {gate ? (
        <AdGate
          meta={gate.meta}
          onContinue={continueToVideo}
          onDismiss={dismissGate}
        />
      ) : null}

      {toast ? (
        <div className="app-toast" role="status">
          <BookmarkIcon filled />
          <span>{toast}</span>
        </div>
      ) : null}
    </>
  );
}
