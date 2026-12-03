import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalog } from "../lib/catalog.js";
import { formatPosition } from "../lib/format.js";
import { directUrl, idOf, PLAYER_API } from "../lib/player.js";
import {
  SOURCES,
  SOURCE_IDS,
  buildSourceUrl,
  canPlaySource,
  sourceLabel,
} from "../lib/sources.js";
import {
  clearProgressEntry,
  getProgress,
  resumeSeconds,
  saveProgress,
} from "../lib/progress.js";
import { recordHistory } from "../lib/history.js";
import { themeHex } from "../lib/settings.js";
import {
  BookmarkIcon,
  ChevronLeft,
  ExternalLinkIcon,
  MaximizeIcon,
  MinimizeIcon,
  RotateIcon,
  XIcon,
} from "./Icons.jsx";
import PanicButton from "./PanicButton.jsx";

function parseProgressMessage(raw) {
  let payload = raw;
  if (typeof raw === "string") {
    try {
      payload = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!payload || typeof payload !== "object") return null;
  const body =
    payload.data && typeof payload.data === "object" ? payload.data : payload;
  const position = Number(
    body.currentTime ?? body.current_time ?? body.position ?? body.time
  );
  if (!Number.isFinite(position)) return null;
  const duration = Number(body.duration);
  return {
    position: Math.max(0, position),
    duration: Number.isFinite(duration) ? duration : 0,
  };
}

function isPlayerOrigin(origin) {
  if (!origin) return false;
  if (origin === window.location.origin) return true;
  return /^https:\/\/([a-z0-9-]+\.)?vidfast\.(vc|pro|net|io|in|me|pm|xyz)$/i.test(
    origin
  );
}

export default function PlayerView({
  meta,
  autoplay,
  onBack,
  settings,
  onProgressSaved,
  onPickSource,
  saved = false,
  onToggleSave,
}) {
  const remember = settings?.rememberProgress !== false;
  const proxy = settings?.proxyPlayer !== false;
  const theme = themeHex(settings?.playerTheme);
  const wantsAutoplay = autoplay && settings?.autoplay !== false;

  const [videos, setVideos] = useState([]);
  const [hintOpen, setHintOpen] = useState(true);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [src, setSrc] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [resumeAt, setResumeAt] = useState(0);
  const [sourceId, setSourceId] = useState(() =>
    SOURCE_IDS.includes(settings?.source) ? settings.source : "cinesrc"
  );
  const [failedSources, setFailedSources] = useState([]);
  const [sourceNotice, setSourceNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);
  const iframeRef = useRef(null);
  const positionRef = useRef(0);
  const durationRef = useRef(0);
  const remoteRef = useRef(false);
  const lastPersist = useRef(0);
  const lastAppSync = useRef(0);
  const loadedRef = useRef(false);
  const noticeTimer = useRef(0);
  const rememberRef = useRef(remember);
  rememberRef.current = remember;

  const isSeries = meta?.type === "series";
  const id = idOf(meta);
  const metaId = meta?.id || meta?.imdb_id;

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(
        Boolean(document.fullscreenElement || document.webkitFullscreenElement)
      );
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const target = containerRef.current || document.documentElement;
        if (target.requestFullscreen) await target.requestFullscreen();
        else if (target.webkitRequestFullscreen)
          await target.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen)
          await document.webkitExitFullscreen();
      }
    } catch {}
  }, []);

  const flashNotice = useCallback((text, ms = 2200) => {
    setSourceNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setSourceNotice(""), ms);
  }, []);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  const persist = useCallback(
    (value, total) => {
      if (!remember || !meta?.id || !Number.isFinite(value) || value < 5) return;
      saveProgress(meta, {
        position: value,
        duration: total || durationRef.current,
        season: isSeries ? season : undefined,
        episode: isSeries ? episode : undefined,
      });
      recordHistory(meta);
      if (Date.now() - lastAppSync.current > 12000) {
        lastAppSync.current = Date.now();
        onProgressSaved?.();
      }
    },
    [remember, meta, isSeries, season, episode, onProgressSaved]
  );

  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  }, [persist]);

  useEffect(
    () => () => {
      const pos = positionRef.current;
      if (pos > 5) persistRef.current?.(pos, durationRef.current);
      onProgressSaved?.();
    },
    [onProgressSaved]
  );

  // Load episodes for series
  useEffect(() => {
    let alive = true;
    setVideos([]);
    setFailedSources([]);
    setSourceNotice("");
    setReady(false);
    setError("");
    setPosition(0);
    setDuration(0);
    setResumeAt(0);
    positionRef.current = 0;
    remoteRef.current = false;

    if (!id) {
      setError("This title has no playable id.");
      return undefined;
    }

    if (!isSeries) {
      const start = rememberRef.current ? resumeSeconds(getProgress(meta)) : 0;
      setResumeAt(start);
      setPosition(start);
      positionRef.current = start;
      return undefined;
    }

    catalog
      .meta("series", metaId)
      .then(({ meta: full }) => {
        if (!alive) return;
        const list = (Array.isArray(full?.videos) ? full.videos : [])
          .filter(
            (video) =>
              Number.isFinite(video.season) &&
              video.season >= 1 &&
              Number.isFinite(video.number)
          )
          .sort((a, b) => a.season - b.season || a.number - b.number);

        if (!list.length) {
          setError("No episodes were listed for this series.");
          return;
        }

        const mostRecent = list
          .map((video) => ({
            video,
            entry: getProgress(meta, video.season, video.number),
          }))
          .filter((item) => item.entry?.updatedAt)
          .sort((a, b) => b.entry.updatedAt - a.entry.updatedAt)[0];

        const first = mostRecent?.video || list[0];
        const start = rememberRef.current
          ? resumeSeconds(getProgress(meta, first.season, first.number))
          : 0;

        setVideos(list);
        setSeason(first.season);
        setEpisode(first.number);
        setResumeAt(start);
        setPosition(start);
        positionRef.current = start;
      })
      .catch(() => {
        if (alive) setError("Episodes could not be loaded.");
      });

    return () => {
      alive = false;
    };
  }, [id, isSeries, meta, metaId]);

  // Build stream URL
  useEffect(() => {
    if (!id) return;
    if (isSeries && (!videos.length || !season || !episode)) return;

    const start =
      positionRef.current > 45 ? Math.floor(positionRef.current) : resumeAt;

    const url = buildSourceUrl({
      source: sourceId,
      meta,
      season: isSeries ? season : null,
      episode: isSeries ? episode : null,
      startAt: start,
      autoplay: wantsAutoplay,
      theme,
      proxy,
    });

    loadedRef.current = false;
    setReady(false);

    if (!url) {
      flashNotice(
        `${sourceLabel(sourceId)} cannot play this title — switching source.`
      );
      setFailedSources((prev) =>
        prev.includes(sourceId) ? prev : [...prev, sourceId]
      );
      return;
    }

    setError("");
    setSrc(url);
  }, [
    attempt,
    episode,
    flashNotice,
    id,
    isSeries,
    meta,
    proxy,
    resumeAt,
    season,
    sourceId,
    theme,
    videos.length,
    wantsAutoplay,
  ]);

  // Failover to next available source
  useEffect(() => {
    if (!failedSources.includes(sourceId)) return;
    const next = SOURCES.find(
      (source) =>
        !failedSources.includes(source.id) && canPlaySource(source, meta)
    );
    if (next) {
      setSourceId(next.id);
      return;
    }
    setError(
      "No source could load this title. Pick another source or open it in a new window."
    );
  }, [failedSources, meta, sourceId]);

  // Timeout dead sources
  useEffect(() => {
    if (!src || ready) return undefined;
    const pending = sourceId;
    const timer = window.setTimeout(() => {
      if (loadedRef.current) return;
      flashNotice(
        `${sourceLabel(pending)} took too long — trying next source.`
      );
      setFailedSources((prev) =>
        prev.includes(pending) ? prev : [...prev, pending]
      );
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [flashNotice, ready, sourceId, src]);

  // Listen for iframe progress messages
  useEffect(() => {
    const onMessage = (event) => {
      const frame = iframeRef.current;
      if (!isPlayerOrigin(event.origin)) return;
      if (frame && event.source && event.source !== frame.contentWindow) return;
      const sample = parseProgressMessage(event.data);
      if (!sample) return;
      remoteRef.current = true;
      setPosition(sample.position);
      if (sample.duration) setDuration(sample.duration);
      if (remember && Date.now() - lastPersist.current > 5000) {
        lastPersist.current = Date.now();
        persist(sample.position, sample.duration || durationRef.current);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [persist, remember]);

  // Auto-persist debounced
  useEffect(() => {
    if (!remember || position < 5) return undefined;
    const timer = window.setTimeout(
      () => persist(position, duration),
      1500
    );
    return () => window.clearTimeout(timer);
  }, [position, duration, persist, remember]);

  // Periodic position ticker while playing
  useEffect(() => {
    if (!ready) return undefined;
    const timer = window.setInterval(() => {
      if (remoteRef.current) return;
      if (document.visibilityState !== "visible") return;
      setPosition((prev) => {
        const next = prev + 5;
        if (durationRef.current > 0 && next > durationRef.current) {
          return durationRef.current;
        }
        return next;
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [ready]);

  const seasons = useMemo(
    () => [...new Set(videos.map((video) => video.season))].sort((a, b) => a - b),
    [videos]
  );

  const seasonEpisodes = useMemo(
    () =>
      videos
        .filter((video) => video.season === season)
        .sort((a, b) => a.number - b.number),
    [season, videos]
  );

  const currentEpisode = seasonEpisodes.find(
    (video) => video.number === episode
  );

  const startEpisode = (nextSeason, number) => {
    const start = remember
      ? resumeSeconds(getProgress(meta, nextSeason, number))
      : 0;
    if (nextSeason !== season) setSeason(nextSeason);
    setEpisode(number);
    setResumeAt(start);
    setPosition(start);
    positionRef.current = start;
    setDuration(0);
    setReady(false);
    remoteRef.current = false;
    recordHistory(meta);
  };

  const pickEpisode = (number) => startEpisode(season, number);

  const pickSeason = (value) => {
    const nextSeason = Number(value);
    if (!Number.isFinite(nextSeason) || nextSeason === season) return;
    const list = videos
      .filter((video) => video.season === nextSeason)
      .sort((a, b) => a.number - b.number);
    if (!list.length) return;
    const keep = list.some((video) => video.number === episode);
    startEpisode(nextSeason, keep ? episode : list[0].number);
  };

  const startOver = () => {
    clearProgressEntry(
      meta,
      isSeries ? season : undefined,
      isSeries ? episode : undefined
    );
    positionRef.current = 0;
    setResumeAt(0);
    setPosition(0);
    setDuration(0);
    setReady(false);
    remoteRef.current = false;
    setAttempt((value) => value + 1);
    onProgressSaved?.();
    flashNotice("Starting from beginning", 1600);
  };

  const changeSource = (next) => {
    if (!SOURCE_IDS.includes(next)) return;
    setSourceId(next);
    setFailedSources((prev) => prev.filter((entry) => entry !== next));
    setSourceNotice("");
    setError("");
    setReady(false);
    loadedRef.current = false;
    onPickSource?.(next);
  };

  const tryNextSource = () => {
    const index = SOURCES.findIndex((source) => source.id === sourceId);
    const order = [...SOURCES.slice(index + 1), ...SOURCES.slice(0, index)];
    const next = order.find(
      (source) => source.id !== sourceId && canPlaySource(source, meta)
    );
    if (!next) {
      flashNotice("No other source available.");
      return;
    }
    changeSource(next.id);
    flashNotice(`Trying ${next.label}.`);
  };

  if (!meta) return null;

  const status = error
    ? error
    : ready
      ? ""
      : !src && isSeries
        ? "Loading episodes…"
        : "Loading player…";

  return (
    <main
      id="main"
      ref={containerRef}
      className={`player player-fullscreen${isFullscreen ? " is-fullscreen" : ""}`}
    >
      <header className="player-head player-fixed-header">
        <div className="player-header-left">
          <button
            type="button"
            className="player-back"
            onClick={onBack}
            aria-label="Back to browse"
            title="Back to browse"
          >
            <ChevronLeft />
          </button>
          <div className="player-heading">
            <h1>{meta.name}</h1>
            {isSeries && (
              <span className="player-subhead">
                S{season}:E{episode}
                {currentEpisode?.name ? ` · ${currentEpisode.name}` : ""}
              </span>
            )}
          </div>
        </div>

        <div className="player-header-center">
          {resumeAt > 45 ? (
            <div
              className="player-resume-chip"
              role="status"
              title={`Resumed at ${formatPosition(resumeAt)}`}
            >
              <RotateIcon />
              <span>Resumed {formatPosition(resumeAt)}</span>
              <button
                type="button"
                className="player-resume-reset-chip"
                onClick={startOver}
                title="Restart from beginning"
              >
                Reset
              </button>
            </div>
          ) : null}

          <label className="sourcebar-field">
            <span>Source</span>
            <select
              value={sourceId}
              onChange={(event) => changeSource(event.target.value)}
            >
              {SOURCES.map((source) => (
                <option
                  key={source.id}
                  value={source.id}
                  disabled={!canPlaySource(source, meta)}
                >
                  {source.label}
                  {failedSources.includes(source.id) ? " — failed" : ""}
                  {canPlaySource(source, meta) ? "" : " — no id"}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="player-ctrl-btn player-ctrl-icon"
            onClick={tryNextSource}
            title="Switch to next source"
            aria-label="Switch to next source"
          >
            <RotateIcon />
          </button>

          {isSeries && videos.length ? (
            <>
              {seasons.length > 1 ? (
                <label className="sourcebar-field">
                  <span>Season</span>
                  <select
                    value={season}
                    onChange={(event) => pickSeason(event.target.value)}
                  >
                    {seasons.map((number) => (
                      <option key={number} value={number}>
                        S{number}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="sourcebar-field player-episode-picker">
                <span>Ep</span>
                <select
                  value={episode}
                  onChange={(event) => pickEpisode(Number(event.target.value))}
                >
                  {seasonEpisodes.map((video) => (
                    <option key={video.number} value={video.number}>
                      {String(video.number).padStart(2, "0")} ·{" "}
                      {video.name || `Episode ${video.number}`}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
        </div>

        <div className="player-header-actions">
          {sourceNotice ? (
            <span className="player-header-notice" role="status">
              {sourceNotice}
            </span>
          ) : null}
          {onToggleSave ? (
            <button
              type="button"
              className={`player-action-icon-btn player-save-btn${
                saved ? " is-saved" : ""
              }`}
              onClick={() => onToggleSave(meta)}
              aria-pressed={saved}
              aria-label={saved ? "Remove from Watchlist" : "Add to Watchlist"}
              title={saved ? "Remove from Watchlist" : "Add to Watchlist"}
            >
              <BookmarkIcon filled={saved} />
            </button>
          ) : null}
          <button
            type="button"
            className="player-action-icon-btn"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
            title={isFullscreen ? "Exit full screen" : "Enter full screen"}
          >
            {isFullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
          </button>
          <a
            className="player-action-icon-btn"
            href={directUrl(src) || PLAYER_API}
            target="_blank"
            rel="noreferrer"
            aria-label="Open in new window"
            title="Open in new window"
          >
            <ExternalLinkIcon />
          </a>
          <PanicButton className="player-panic" />
        </div>
      </header>

      <div className="stage player-stage">
        <iframe
          key={`${sourceId}-${attempt}-${season}-${episode}`}
          ref={iframeRef}
          src={src || "about:blank"}
          title={`${meta.name} player${
            isSeries ? ` season ${season} episode ${episode}` : ""
          }`}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
          onLoad={(event) => {
            if (event.currentTarget.src.includes("about:blank")) return;
            loadedRef.current = true;
            setReady(true);
            setSourceNotice("");
            setError("");
          }}
        />
        {status ? (
          <div className="stage-status" role="status">
            {error ? null : <span className="spinner" aria-hidden="true" />}
            <span>{status}</span>
          </div>
        ) : null}
      </div>

      {hintOpen ? (
        <div className="player-source-hint" role="note">
          <span className="player-source-hint-dot" aria-hidden="true" />
          <span className="player-source-hint-text">
            If your video isn’t loading, try a different source.
          </span>
          <button
            type="button"
            className="player-source-hint-action"
            onClick={tryNextSource}
          >
            <RotateIcon />
            Next source
          </button>
          <button
            type="button"
            className="player-source-hint-close"
            onClick={() => setHintOpen(false)}
            aria-label="Dismiss tip"
            title="Dismiss"
          >
            <XIcon />
          </button>
        </div>
      ) : null}
    </main>
  );
}
