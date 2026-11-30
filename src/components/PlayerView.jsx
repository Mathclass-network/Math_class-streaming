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
import {
  clearProgressEntry,
  getProgress,
  resumeSeconds,
  saveProgress,
} from "../lib/progress.js";
import { themeHex } from "../lib/settings.js";
import { ChevronLeft, RotateIcon } from "./Icons.jsx";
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
  saved = false,
  onToggleSave,
  settings,
  onProgressSaved,
  onPickSource,
  onOpen,
  progressFor,
}) {
  const remember = settings?.rememberProgress !== false;
  const proxy = settings?.proxyPlayer !== false;
  const theme = themeHex(settings?.playerTheme);
  const wantsAutoplay = autoplay && settings?.autoplay !== false;

  const [videos, setVideos] = useState([]);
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

  const iframeRef = useRef(null);
  const positionRef = useRef(0);
  const durationRef = useRef(0);
  const remoteRef = useRef(false);
  const lastPersist = useRef(0);
  const lastAppSync = useRef(0);
  const loadedRef = useRef(false);
  // Toggling "Remember progress" mid-playback must not tear the player down and
  // jump to another episode, so the per-title reset reads it through a ref.
  const rememberRef = useRef(remember);
  rememberRef.current = remember;

  const isSeries = meta?.type === "series";
  const id = idOf(meta);
  const metaId = meta?.id || meta?.imdb_id;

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

  // Reset per title; the embed URL itself is built by the source effect below,
  // so changing sources never needs to reload the episode list.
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
      setSourceNotice(
        `${sourceLabel(sourceId)} cannot play this title — trying the next source.`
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

  // Walk down the list whenever the chosen source is marked broken.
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
      "No source could load this title. Pick another source or open it in a new tab."
    );
  }, [failedSources, meta, sourceId]);

  // A cross-origin frame that never fires load counts as a dead source.
  useEffect(() => {
    if (!src || ready) return undefined;
    const pending = sourceId;
    const timer = window.setTimeout(() => {
      if (loadedRef.current) return;
      setSourceNotice(
        `${sourceLabel(pending)} did not load — switching source.`
      );
      setFailedSources((prev) =>
        prev.includes(pending) ? prev : [...prev, pending]
      );
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [ready, sourceId, src]);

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

  useEffect(() => {
    if (!remember || position < 5) return undefined;
    const timer = window.setTimeout(
      () => persist(position, duration),
      1500
    );
    return () => window.clearTimeout(timer);
  }, [position, duration, persist, remember]);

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
  };

  const pickEpisode = (number) => startEpisode(season, number);

  // A new season can be shorter than the old one, so keep the same episode
  // number only when it exists there, otherwise land on its first episode.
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
      setSourceNotice("No other source can play this title.");
      return;
    }
    changeSource(next.id);
    setSourceNotice(`Trying ${next.label}.`);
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
    <main id="main" className="player player-fullscreen">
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
          </div>
          <PanicButton className="player-panic" />
        </div>

        <div className="player-controls">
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
                      <option key={number} value={number}>Season {number}</option>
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
                      {String(video.number).padStart(2, "0")} · {video.name || `Episode ${video.number}`}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          {sourceNotice ? (
            <p className="sourcebar-note" role="status">{sourceNotice}</p>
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
