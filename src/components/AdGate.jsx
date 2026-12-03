import { useEffect, useRef } from "react";
import AdSlot from "./AdSlot.jsx";
import Portal from "./Portal.jsx";
import { PlayIcon } from "./Icons.jsx";

const FOCUSABLE =
  'a[href], button:not([disabled]), select, input, [tabindex]:not([tabindex="-1"])';

// The ad that stands between a click and the video. Playback only begins once
// the viewer continues, so the ad cannot be skipped by the popup closing.
export default function AdGate({ meta, onContinue, onDismiss }) {
  const panelRef = useRef(null);
  const continueRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const body = document.body;
    const overflow = body.style.overflow;
    body.style.overflow = "hidden";
    continueRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onDismiss();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter(
        (node) => node.offsetParent !== null
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus?.();
    };
  }, [onDismiss]);

  const isSeries = meta?.type === "series";

  return (
    <Portal>
      <div
        className="ad-gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ad-gate-title"
      >
        <div className="ad-gate-backdrop" onClick={onDismiss} aria-hidden="true" />
        <div className="ad-gate-panel" ref={panelRef}>
          <p className="ad-gate-kicker">Advertisement</p>
          <h2 className="ad-gate-title" id="ad-gate-title">
            {isSeries ? "Your episode is ready" : "Your film is ready"}
          </h2>
          <p className="ad-gate-copy">
            <strong>{meta?.name}</strong> plays on the next screen. This ad is
            what keeps every title free to watch.
          </p>

          <div className="ad-gate-slot">
            <AdSlot cols={3} mobileCols={2} imageWidth={260} />
          </div>
          <div className="ad-gate-slot">
            <AdSlot rows={2} cols={4} mobileCols={2} imageWidth={200} />
          </div>

          <div className="ad-gate-actions">
            <button
              type="button"
              className="btn btn-primary ad-gate-continue"
              ref={continueRef}
              onClick={onContinue}
            >
              <PlayIcon />
              Continue to video
            </button>
            <button type="button" className="ad-gate-back" onClick={onDismiss}>
              Back to browse
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
