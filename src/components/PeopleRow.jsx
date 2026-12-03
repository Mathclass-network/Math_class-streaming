import { useCallback, useEffect, useRef, useState } from "react";
import { initials } from "../lib/format.js";
import { ChevronLeft, ChevronRight } from "./Icons.jsx";

// A scrollable strip of actor cards. People have no playable title, so these
// cards are informational: portrait, name and what the person is known for.
export default function PeopleRow({ title, note, people = [], index = 0 }) {
  const shelfRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const node = shelfRef.current;
    if (!node) return;
    setEdges({
      left: node.scrollLeft > 4,
      right: node.scrollLeft + node.clientWidth < node.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    updateEdges();
  }, [people.length, updateEdges]);

  useEffect(() => {
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);

  const scroll = (direction) => {
    const node = shelfRef.current;
    if (!node) return;
    node.scrollBy({
      left: direction * Math.max(240, node.clientWidth * 0.8),
      behavior: "smooth",
    });
  };

  if (!people.length) return null;

  return (
    <section className="row" style={{ "--i": index }}>
      <div className="shelf-head">
        <div className="shelf-heading">
          <h2>{title}</h2>
          {note ? <p className="row-note">{note}</p> : null}
        </div>
        <div className="shelf-actions">
          <button
            type="button"
            className="arrow"
            onClick={() => scroll(-1)}
            disabled={!edges.left}
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="arrow"
            onClick={() => scroll(1)}
            disabled={!edges.right}
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      <div
        className="shelf person-shelf"
        role="list"
        aria-label={title}
        tabIndex={0}
        ref={shelfRef}
        onScroll={updateEdges}
      >
        {people.map((person) => (
          <article className="person-card" role="listitem" key={person.id}>
            <span className="person-avatar" aria-hidden="true">
              {person.image ? (
                <img
                  src={person.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span>{initials(person.name)}</span>
              )}
            </span>
            <span className="person-text">
              <span className="person-name">{person.name}</span>
              <span className="person-meta">{person.meta || "Actor"}</span>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
