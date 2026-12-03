import AdBreak from "./AdBreak.jsx";
import PeopleRow from "./PeopleRow.jsx";
import Shelf from "./Shelf.jsx";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Actors first, then the movies with the name, then the shows with the name.
export default function SearchResults({
  search,
  onOpen,
  onClear,
  onRetry,
  progressFor,
  isSaved,
  onToggleSave,
  embedded = false,
}) {
  const movies = search.movies || [];
  const shows = search.shows || [];
  const actors = search.actors || [];
  const rows = movies.length + shows.length + actors.length;
  const loading = search.status === "loading";
  const title = `Results for “${search.query}”`;
  const Wrapper = embedded ? "section" : "main";

  return (
    <Wrapper
      {...(embedded ? {} : { id: "main" })}
      className={`search-results${embedded ? " is-embedded" : " view-enter"}`}
    >
      {embedded ? (
        <p className="search-view-status" role="status">
          {search.message}
        </p>
      ) : (
      <header className="page-head">
        <div>
          <p className="eyebrow">Search</p>
          <h1>{title}</h1>
          <p className="page-sub">{search.message}</p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={onClear}>
          Clear search
        </button>
      </header>
      )}

      {loading && !rows ? (
        <Shelf
          title="Searching"
          items={[]}
          status="loading"
          onOpen={onOpen}
          progressFor={progressFor}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          index={0}
        />
      ) : null}

      {search.status === "error" ? (
        <Shelf
          title={title}
          note={search.message}
          items={[]}
          status="error"
          onRetry={onRetry}
          onOpen={onOpen}
          progressFor={progressFor}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          index={0}
        />
      ) : null}

      {search.status === "empty" ? (
        <Shelf
          title={title}
          note={search.message}
          items={[]}
          status="empty"
          emptyMessage={`No actors, movies or shows match “${search.query}”. Try another name.`}
          onOpen={onOpen}
          progressFor={progressFor}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
          index={0}
        />
      ) : null}

      {rows ? (
        <>
          <PeopleRow
            title="Actors"
            note={`Matching “${search.query}”`}
            people={actors}
            index={0}
          />

          <Shelf
            title="Movies"
            note={plural(movies.length, "movie")}
            items={movies}
            status={movies.length ? "ready" : "empty"}
            emptyMessage={`No movies match “${search.query}”.`}
            onOpen={onOpen}
            progressFor={progressFor}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
            index={1}
          />

          <Shelf
            title="Shows"
            note={plural(shows.length, "show")}
            items={shows}
            status={shows.length ? "ready" : "empty"}
            emptyMessage={`No shows match “${search.query}”.`}
            onOpen={onOpen}
            progressFor={progressFor}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
          isSaved={isSaved}
          onToggleSave={onToggleSave}
            index={2}
          />

          <AdBreak />
        </>
      ) : null}
    </Wrapper>
  );
}
