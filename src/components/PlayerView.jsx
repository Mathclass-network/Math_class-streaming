import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalog } from "../lib/catalog.js";
import { directUrl, idOf, PLAYER_API } from "../lib/player.js";
import {
  SOURCES,
  SOURCE_IDS,
  buildSourceUrl,
  canPlaySource,
  sourceLabel,
} from "../lib/sources.js";
import { themeHex } from "../lib/settings.js";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLinkIcon,
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  RotateIcon,
} from "./Icons.jsx";
import PanicButton from "./PanicButton.jsx";

export default function PlayerView({
  meta,
  autoplay,
  onBack,
  settings,
  onPickSource,
}) {
  const proxy = settings?.proxyPlayer !== false;
  const theme = themeHex(settings?.playerTheme);
  const wantsAutoplay = autoplay && settings?.autoplay !== false;

  const [videos, setVideos] = useState([]);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [src, setSrc] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [sourceId, setSourceId] = useState(() =>
    SOURCE_IDS.includes(settings?.source) ? settings.source : "cinesrc"
  );
  const [failedSources, setFailedSources] = useState([]);
  const [sourceNotice, setSourceNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [isPlaying, setIsPlaying] = useState(wantsAutoplay);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef(null);
  const iframeRef = useRef(null);
  const loadedRef = useRef(false);
  const noticeTimer = useRef(0);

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

  // PostMessage helper to send external playback commands to iframe
  const sendPlayerCommand = useCallback((command, value) => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage({ method: command, value }, "*");
      win.postMessage({ action: command, value }, "*");
      win.postMessage(
        JSON.stringify({
          event: "command",
          func:
            command === "play"
              ? "playVideo"
              : command === "pause"
                ? "pauseVideo"
                : command,
          args: value !== undefined ? [value] : [],
        }),
        "*"
      );
      win.postMessage(
        JSON.stringify({ type: `player:${command}`, payload: value }),
        "*"
      );
    } catch {}
  }, []);

  const flashNotice = useCallback((text, ms = 1800) => {
    setSourceNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setSourceNotice(""), ms);
  }, []);

  const togglePlayPause = useCallback(() => {
    const next = !isPlaying;
    setIsPlaying(next);
    sendPlayerCommand(next ? "play" : "pause");
    flashNotice(next ? "Playing" : "Paused", 1400);
  }, [isPlaying, sendPlayerCommand, flashNotice]);

  const seekRelative = useCallback(
    (offsetSeconds) => {
      sendPlayerCommand("seek", offsetSeconds);
      flashNotice(
        `${offsetSeconds > 0 ? "+" : ""}${offsetSeconds}s`,
        1400
      );
    },
    [sendPlayerCommand, flashNotice]
  );

  const reloadStream = useCallback(() => {
    setAttempt((val) => val + 1);
    setReady(false);
    flashNotice("Reloading stream…", 2000);
  }, [flashNotice]);

  // Load episodes for series
  useEffect(() => {
    let alive = true;
    setVideos([]);
    setFailedSources([]);
    setSourceNotice("");
    setReady(false);
    setError("");

    if (!id) {
      setError("This title has no playable id.");
      return undefined;
    }

    if (!isSeries) return undefined;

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

        setVideos(list);
        setSeason(list[0].season);
        setEpisode(list[0].number);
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

    const url = buildSourceUrl({
      source: sourceId,
      meta,
      season: isSeries ? season : null,
      episode: isSeries ? episode : null,
      startAt: 0,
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

  const currentEpisodeIndex = seasonEpisodes.findIndex(
    (video) => video.number === episode
  );
  const currentEpisode = seasonEpisodes[currentEpisodeIndex];
  const hasPreviousEpisode = currentEpisodeIndex > 0;
  const hasNextEpisode =
    currentEpisodeIndex >= 0 && currentEpisodeIndex < seasonEpisodes.length - 1;

  const startEpisode = (nextSeason, number) => {
    if (nextSeason !== season) setSeason(nextSeason);
    setEpisode(number);
    setReady(false);
    setIsPlaying(true);
  };

  const pickEpisode = (number) => startEpisode(season, number);

  const goToPreviousEpisode = () => {
    if (hasPreviousEpisode) {
      pickEpisode(seasonEpisodes[currentEpisodeIndex - 1].number);
    }
  };

  const goToNextEpisode = () => {
    if (hasNextEpisode) {
      pickEpisode(seasonEpisodes[currentEpisodeIndex + 1].number);
    }
  };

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
        <div className="player-title-row">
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
            {isSeries ? (
              <span className="player-subhead">
                S{season}:E{episode}
                {currentEpisode?.name ? ` · ${currentEpisode.name}` : ""}
              </span>
            ) : null}
          </div>
          <div className="player-header-actions">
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
        </div>

        <div className="player-controls">
          {/* External playback transport controls */}
          <div
            className="player-transport-bar"
            role="group"
            aria-label="Playback controls"
          >
            <button
              type="button"
              className="player-ctrl-btn"
              onClick={() => seekRelative(-10)}
              title="Rewind 10 seconds"
              aria-label="Rewind 10 seconds"
            >
              -10s
            </button>
            <button
              type="button"
              className="player-ctrl-btn player-ctrl-play"
              onClick={togglePlayPause}
              title={isPlaying ? "Pause" : "Play"}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
              <span>{isPlaying ? "Pause" : "Play"}</span>
            </button>
            <button
              type="button"
              className="player-ctrl-btn"
              onClick={() => seekRelative(10)}
              title="Forward 10 seconds"
              aria-label="Forward 10 seconds"
            >
              +10s
            </button>
          </div>

          {/* Source selection and reload stream */}
          <div className="player-source-bar">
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
              className="player-ctrl-btn player-quick-btn"
              onClick={tryNextSource}
              title="Switch to next source"
            >
              Next source
            </button>
            <button
              type="button"
              className="player-ctrl-btn player-ctrl-icon"
              onClick={reloadStream}
              title="Reload stream"
              aria-label="Reload stream"
            >
              <RotateIcon />
            </button>
          </div>

          {/* Series season & episode quick selectors */}
          {isSeries && videos.length ? (
            <div className="player-episodes-bar">
              <button
                type="button"
                className="player-ctrl-btn player-ep-nav"
                onClick={goToPreviousEpisode}
                disabled={!hasPreviousEpisode}
                title="Previous episode"
                aria-label="Previous episode"
              >
                <ChevronLeft /> Prev
              </button>

              {seasons.length > 1 ? (
                <label className="sourcebar-field">
                  <span>Season</span>
                  <select
                    value={season}
                    onChange={(event) => pickSeason(event.target.value)}
                  >
                    {seasons.map((number) => (
                      <option key={number} value={number}>
                        Season {number}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="sourcebar-field player-episode-picker">
                <span>Episode</span>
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

              <button
                type="button"
                className="player-ctrl-btn player-ep-nav"
                onClick={goToNextEpisode}
                disabled={!hasNextEpisode}
                title="Next episode"
                aria-label="Next episode"
              >
                Next <ChevronRight />
              </button>
            </div>
          ) : null}

          {sourceNotice ? (
            <p className="sourcebar-note" role="status">
              {sourceNotice}
            </p>
          ) : null}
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
    </main>
  );
}
