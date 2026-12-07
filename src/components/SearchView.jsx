import { useEffect, useRef } from "react";
import { SearchIcon, XIcon } from "./Icons.jsx";
import SearchResults from "./SearchResults.jsx";
import AdBreak from "./AdBreak.jsx";

// A page that is just a search bar, with results filling in underneath.
export default function SearchView({
  query = "",
  search,
  onQueryChange,
  onSubmit,
  onClear,
  onExit,
  onOpen,
  onRetry,
  isSaved,
  onToggleSave,
  progressFor,
  focusKey = 0,
  hideBar = false,
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [focusKey]);

  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (query) onClear();
    else onExit?.();
  };

  return (
    <main id="main" className="search-view view-enter">
      {hideBar ? (
        <header className="search-view-head">
          <p className="eyebrow">Search</p>
          <h1>{query ? <>Results for <strong>“{query}”</strong></> : "Find something to watch"}</h1>
        </header>
      ) : null}
      {hideBar ? null : <form
        className="search-view-bar"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(query);
        }}
      >
        <label htmlFor="search-view-input" className="sr-only">
          Search movies, shows and actors
        </label>
        <span className="search-view-icon" aria-hidden="true">
          <SearchIcon />
        </span>
        <input
          id="search-view-input"
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search movies, shows, actors…"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {query ? (
          <button
            type="button"
            className="search-view-clear"
            aria-label="Clear search"
            onClick={() => {
              onClear();
              inputRef.current?.focus();
            }}
          >
            <XIcon />
          </button>
        ) : null}
      </form>}

      {search ? (
        <SearchResults
          search={search}
          embedded
          onOpen={onOpen}
          onClear={onClear}
          onRetry={onRetry}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          progressFor={progressFor}
        />
      ) : (
        <>
          <p className="search-view-hint">
            {hideBar ? "Type in the search bar above to find a movie, show or actor." : "Start typing to find a movie, show or actor."}
          </p>
          <AdBreak />
        </>
      )}
    </main>
  );
}
