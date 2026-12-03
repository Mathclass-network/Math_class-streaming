import { useEffect, useRef, useState } from "react";
import { GAMES_URL } from "../lib/constants.js";
import { ChevronDown, FilmIcon, GamepadIcon } from "./Icons.jsx";
import { usePanicShortcut } from "./PanicButton.jsx";

// The only chrome left at the top: the math_class:network switcher, floating
// as a glass pill over the page. Everything else lives in the side rail /
// bottom bar.
export default function Header({ onHome }) {
  const [brandOpen, setBrandOpen] = useState(false);
  const brandRef = useRef(null);
  const brandButtonRef = useRef(null);

  // Global panic shortcut ']'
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

  const goMovies = (event) => {
    event.preventDefault();
    setBrandOpen(false);
    onHome?.();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="nav-wrapper is-brand-only">
      <div className="nav-brand-wrap" ref={brandRef}>
        <button
          type="button"
          ref={brandButtonRef}
          className={`nav-brand-pill${brandOpen ? " is-open" : ""}`}
          aria-expanded={brandOpen}
          aria-haspopup="menu"
          aria-controls="nav-brand-menu"
          title="Switch between unblocked movies and games"
          onClick={() => setBrandOpen((open) => !open)}
        >
          math_class:network
          <ChevronDown />
        </button>

        {brandOpen ? (
          <div
            id="nav-brand-menu"
            className="nav-dropdown nav-brand-menu"
            role="menu"
            aria-label="math_class network"
          >
            <a
              className="nav-brand-item"
              href="/"
              role="menuitem"
              aria-current="page"
              onClick={goMovies}
            >
              <FilmIcon />
              <span>
                <strong>Unblocked movies</strong>
                <small>You're on the movies site</small>
              </span>
            </a>
            <a
              className="nav-brand-item"
              href={GAMES_URL}
              role="menuitem"
              target="_blank"
              rel="noreferrer"
              onClick={() => setBrandOpen(false)}
            >
              <GamepadIcon />
              <span>
                <strong>Unblocked games</strong>
                <small>Open math_games in a new tab</small>
              </span>
            </a>
          </div>
        ) : null}
      </div>
    </header>
  );
}
