import { useCallback, useEffect, useRef, useState } from "react";

/* Liquid glass navigation.
   One component, two orientations: a vertical rail on large screens and a
   horizontal tab bar on phones. A single glass lens rides between the tabs on
   a spring, lifts when pressed and can be dragged across the bar. */

const NavHomeIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M11.18 3.22a1.3 1.3 0 0 1 1.64 0l7.4 6.18c.49.41.78 1.02.78 1.66v7.44A2.5 2.5 0 0 1 18.5 21h-3.75a1 1 0 0 1-1-1v-4.25a1.75 1.75 0 0 0-3.5 0V20a1 1 0 0 1-1 1H5.5A2.5 2.5 0 0 1 3 18.5v-7.44c0-.64.29-1.25.78-1.66l7.4-6.18Z" />
  </svg>
);

const NavMoviesIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4Z" />
  </svg>
);

const NavShowsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M4 4h16a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 20 18h-6.5v1.75H17a.75.75 0 0 1 0 1.5H7a.75.75 0 0 1 0-1.5h3.5V18H4a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 4 4Z" />
  </svg>
);

const NavWatchlistIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M6.75 2.75h10.5A1.75 1.75 0 0 1 19 4.5v15.86a.9.9 0 0 1-1.39.76L12 17.6l-5.61 3.52A.9.9 0 0 1 5 20.36V4.5c0-.97.78-1.75 1.75-1.75Z" />
  </svg>
);

const NavSearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10.5 3a7.5 7.5 0 0 1 5.96 12.06l4.17 4.17a1.25 1.25 0 0 1-1.77 1.77l-4.17-4.17A7.5 7.5 0 1 1 10.5 3Zm0 2.6a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Z"
    />
  </svg>
);

const NavSettingsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58ZM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2Z"
    />
  </svg>
);

export const NAV_ITEMS = [
  { id: "home", label: "Home", icon: <NavHomeIcon /> },
  { id: "movies", label: "Movies", icon: <NavMoviesIcon /> },
  { id: "shows", label: "Shows", icon: <NavShowsIcon /> },
  { id: "watchlist", label: "Watchlist", icon: <NavWatchlistIcon /> },
  { id: "search", label: "Search", icon: <NavSearchIcon /> },
  { id: "settings", label: "Settings", icon: <NavSettingsIcon /> },
];

const PADDING = 5;

function rubberBandClamp(val, min, max, overscroll = 14) {
  if (val < min) return min - overscroll * (1 - Math.exp(-(min - val) / 42));
  if (val > max) return max + overscroll * (1 - Math.exp(-(val - max) / 42));
  return val;
}

function roundedRectPath(x, y, w, h) {
  const r = Math.max(0, Math.min(w, h) / 2 - 0.05);
  const f = (n) => n.toFixed(2);
  return `M ${f(x + r)} ${f(y)} H ${f(x + w - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(
    x + w
  )} ${f(y + r)} V ${f(y + h - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(
    y + h
  )} H ${f(x + r)} A ${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)} V ${f(
    y + r
  )} A ${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)} Z`;
}

export function useIsWideScreen(query = "(min-width: 900px)") {
  const get = () =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : true;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setWide(mql.matches);
    onChange();
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, [query]);
  return wide;
}

function TabCells({ items, activeIndex, vertical, withRoles }) {
  return (
    <div
      className="lg-nav-grid"
      style={
        vertical
          ? { gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))` }
          : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }
      }
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          className="lg-nav-cell"
          {...(withRoles
            ? {
                role: "tab",
                "aria-selected": idx === activeIndex,
                "aria-label": item.label,
              }
            : {})}
        >
          <span className="lg-nav-icon">{item.icon}</span>
          <span className="lg-nav-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function LiquidGlassNav({
  items = NAV_ITEMS,
  value,
  onChange,
  orientation = "horizontal",
  className = "",
}) {
  const vertical = orientation === "vertical";
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value)
  );

  const barRef = useRef(null);
  const baseLayerRef = useRef(null);
  const lensRef = useRef(null);
  const restFillRef = useRef(null);
  const glassShellRef = useRef(null);
  const accentLayerRef = useRef(null);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(null);
  const settleTimerRef = useRef(null);
  const gestureRef = useRef({ down: 0, downTime: 0, didDrag: false, start: 0 });

  // Positions run along the bar's main axis: x for the bottom bar, y for the rail.
  const physicsRef = useRef({
    pos: 0,
    v: 0,
    target: 0,
    lift: 0,
    vLift: 0,
    targetLift: 0,
    dragging: false,
    initialized: false,
    W: 0,
    H: 0,
    slot: 0,
    reducedMotion: false,
  });

  useEffect(() => {
    physicsRef.current.reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
  }, []);

  const center = useCallback(
    (index, slot) => PADDING + (index + 0.5) * slot,
    []
  );

  const measure = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    const length = vertical ? rect.height : rect.width;
    const slot = Math.max(0, length - PADDING * 2) / Math.max(1, items.length);
    return { W: rect.width, H: rect.height, slot };
  }, [items.length, vertical]);

  const applyDOM = useCallback(
    (pos, v, lift) => {
      const p = physicsRef.current;
      const lens = lensRef.current;
      if (!p.slot || !p.W || !p.H || !lens) return;

      const { W, H } = p;
      const thick = vertical ? W : H;
      const clampedLift = Math.max(0, Math.min(1.18, lift));
      const visualLift = Math.max(0, Math.min(1, lift));

      const restAlong = p.slot;
      const restCross = thick - 8;
      const liftedAlong = p.slot + (vertical ? 14 : 24);
      const liftedCross = thick + (vertical ? 14 : 18);

      const velNorm = p.reducedMotion ? 0 : Math.min(1, Math.abs(v) / 1150);
      const stretch = 1 + velNorm * 0.28 * visualLift;
      const squash = 1 - velNorm * 0.14 * visualLift;

      const along = (restAlong + (liftedAlong - restAlong) * clampedLift) * stretch;
      const cross = Math.max(
        restCross,
        (restCross + (liftedCross - restCross) * clampedLift) * squash
      );

      const w = vertical ? cross : along;
      const h = vertical ? along : cross;
      const cx = vertical ? W / 2 : pos;
      const cy = vertical ? pos : H / 2;
      const bx = cx - w / 2;
      const by = cy - h / 2;

      lens.style.opacity = "1";
      lens.style.width = `${w.toFixed(2)}px`;
      lens.style.height = `${h.toFixed(2)}px`;
      lens.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;

      if (restFillRef.current) {
        restFillRef.current.style.opacity = `${Math.max(0, 1 - visualLift * 1.9).toFixed(3)}`;
      }
      if (glassShellRef.current) {
        glassShellRef.current.style.opacity = `${Math.min(1, visualLift * 1.25).toFixed(3)}`;
      }

      const accent = accentLayerRef.current;
      if (accent) {
        const mag = p.reducedMotion ? 1 : 1 + 0.16 * visualLift;
        const tx = w / 2 - cx * mag;
        const ty = h / 2 - cy * mag;
        accent.style.width = `${W.toFixed(2)}px`;
        accent.style.height = `${H.toFixed(2)}px`;
        accent.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(
          2
        )}px, 0) scale(${mag.toFixed(4)})`;
      }

      const base = baseLayerRef.current;
      if (base) {
        base.style.clipPath = `path(evenodd, "M -120 -120 H ${(W + 120).toFixed(
          1
        )} V ${(H + 120).toFixed(1)} H -120 Z ${roundedRectPath(bx, by, w, h)}")`;
      }
    },
    [vertical]
  );

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const step = (now) => {
      const prev = lastTimeRef.current ?? now;
      const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
      lastTimeRef.current = now;
      const p = physicsRef.current;

      const stiff = p.dragging ? 540 : 280;
      const damp = p.dragging ? 31 : 20.5;
      p.v += ((p.target - p.pos) * stiff - p.v * damp) * dt;
      p.pos += p.v * dt;

      const rising = p.targetLift > p.lift;
      const liftStiff = rising ? 420 : 280;
      const liftDamp = rising ? 23 : 22;
      p.vLift += ((p.targetLift - p.lift) * liftStiff - p.vLift * liftDamp) * dt;
      p.lift = Math.max(0, p.lift + p.vLift * dt);

      applyDOM(p.pos, p.v, p.lift);

      const settled =
        !p.dragging &&
        Math.abs(p.target - p.pos) < 0.06 &&
        Math.abs(p.v) < 0.35 &&
        Math.abs(p.targetLift - p.lift) < 0.002 &&
        Math.abs(p.vLift) < 0.015;

      if (settled) {
        p.pos = p.target;
        p.v = 0;
        p.lift = p.targetLift;
        p.vLift = 0;
        applyDOM(p.pos, 0, p.lift);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [applyDOM]);

  // Orientation flips when the window crosses the breakpoint: start fresh.
  useEffect(() => {
    physicsRef.current.initialized = false;
  }, [vertical]);

  useEffect(() => {
    const sync = () => {
      const geo = measure();
      if (!geo || !geo.slot) return;
      const p = physicsRef.current;
      p.W = geo.W;
      p.H = geo.H;
      p.slot = geo.slot;
      const c = center(activeIndex, geo.slot);
      if (!p.initialized) {
        p.pos = c;
        p.target = c;
        p.initialized = true;
        applyDOM(c, 0, p.lift);
      } else if (!p.dragging) {
        p.target = c;
        startLoop();
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (barRef.current) ro.observe(barRef.current);
    return () => ro.disconnect();
  }, [activeIndex, applyDOM, center, measure, startLoop, vertical]);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    },
    []
  );

  const nearestIndex = (pos, slot) => {
    const raw = Math.round((pos - PADDING) / Math.max(1, slot) - 0.5);
    return Math.max(0, Math.min(items.length - 1, raw));
  };

  const commitTab = (index, withFlight = false) => {
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    const item = items[clamped];
    if (!item) return;
    const p = physicsRef.current;
    p.target = center(clamped, p.slot);

    if (withFlight) {
      p.targetLift = 1;
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        if (!physicsRef.current.dragging) {
          physicsRef.current.targetLift = 0;
          startLoop();
        }
      }, 210);
    }

    onChange?.(item.id);
    startLoop();
  };

  const axisOf = (e) => (vertical ? e.clientY : e.clientX);

  const handlePointerDown = (e) => {
    const bar = barRef.current;
    if (!bar) return;
    if (e.button !== undefined && e.button !== 0) return;
    bar.setPointerCapture?.(e.pointerId);

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    const p = physicsRef.current;
    const geo = measure();
    if (geo) {
      p.W = geo.W;
      p.H = geo.H;
      p.slot = geo.slot;
    }

    const rect = bar.getBoundingClientRect();
    const local = axisOf(e) - (vertical ? rect.top : rect.left);
    const exact = center(nearestIndex(local, p.slot), p.slot);

    p.dragging = true;
    p.targetLift = 1;
    p.target = exact;
    gestureRef.current = {
      down: axisOf(e),
      downTime: performance.now(),
      didDrag: false,
      start: exact,
    };
    startLoop();
  };

  const handlePointerMove = (e) => {
    const p = physicsRef.current;
    if (!p.dragging) return;
    const delta = axisOf(e) - gestureRef.current.down;
    if (!gestureRef.current.didDrag) {
      if (Math.abs(delta) <= 3) return;
      gestureRef.current.didDrag = true;
    }
    const min = center(0, p.slot);
    const max = center(items.length - 1, p.slot);
    p.target = rubberBandClamp(gestureRef.current.start + delta, min, max, 14);
    startLoop();
  };

  const handlePointerUp = () => {
    const p = physicsRef.current;
    if (!p.dragging) return;
    p.dragging = false;

    const elapsed = performance.now() - gestureRef.current.downTime;
    const quickTap = !gestureRef.current.didDrag && elapsed < 240;
    const projected = gestureRef.current.didDrag ? p.target + p.v * 0.03 : p.target;
    const idx = nearestIndex(projected, p.slot);

    if (quickTap) {
      commitTab(idx, true);
    } else {
      p.targetLift = 0;
      commitTab(idx, false);
    }
  };

  const handleKeyDown = (e) => {
    const next = vertical ? "ArrowDown" : "ArrowRight";
    const prev = vertical ? "ArrowUp" : "ArrowLeft";
    if (e.key === next) {
      e.preventDefault();
      commitTab((activeIndex + 1) % items.length, true);
    } else if (e.key === prev) {
      e.preventDefault();
      commitTab((activeIndex - 1 + items.length) % items.length, true);
    } else if (e.key === "Home") {
      e.preventDefault();
      commitTab(0, true);
    } else if (e.key === "End") {
      e.preventDefault();
      commitTab(items.length - 1, true);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commitTab(activeIndex, true);
    }
  };

  return (
    <nav
      className={`lg-nav ${vertical ? "is-vertical" : "is-horizontal"} ${className}`}
      aria-label="Main navigation"
    >
      <div
        ref={barRef}
        role="tablist"
        aria-orientation={vertical ? "vertical" : "horizontal"}
        aria-label="Main navigation"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="lg-nav-bar"
        style={
          vertical
            ? { height: `${items.length * 64 + PADDING * 2}px` }
            : undefined
        }
      >
        <div aria-hidden="true" className="lg-nav-glass">
          <div className="lg-nav-glass-rim" />
        </div>

        {/* Resting icons, cut out wherever the lens sits. */}
        <div ref={baseLayerRef} className="lg-nav-layer lg-nav-base">
          <TabCells
            items={items}
            activeIndex={activeIndex}
            vertical={vertical}
            withRoles
          />
        </div>

        {/* The lens: a magnified, accent-coloured copy of the tabs beneath it. */}
        <div ref={lensRef} aria-hidden="true" className="lg-nav-lens" style={{ opacity: 0 }}>
          <div ref={restFillRef} className="lg-nav-lens-fill" />
          <div ref={accentLayerRef} className="lg-nav-layer lg-nav-accent">
            <TabCells items={items} activeIndex={activeIndex} vertical={vertical} />
          </div>
          <div ref={glassShellRef} className="lg-nav-lens-shell">
            <div className="lg-nav-lens-rim" />
            <div className="lg-nav-lens-prism" />
          </div>
        </div>
      </div>
    </nav>
  );
}
