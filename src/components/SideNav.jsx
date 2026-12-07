import { GENRES } from "../lib/genres.js";
import {
  BookmarkLineIcon,
  FilmStripIcon,
  HistoryIcon,
  HomeIcon,
  PanelLeftIcon,
  SearchLineIcon,
  SettingsLineIcon,
  TvIcon,
} from "./NavIcons.jsx";

const MAIN = [
  { id: "home", label: "Home", icon: HomeIcon },
  { id: "movies", label: "Movies", icon: FilmStripIcon },
  { id: "shows", label: "Shows", icon: TvIcon },
];

const LIBRARY = [
  { id: "continue", label: "Continue watching", icon: HistoryIcon },
  { id: "watchlist", label: "Watchlist", icon: BookmarkLineIcon },
];

function Item({ id, label, icon: Icon, active, collapsed, count, onSelect }) {
  return (
    <button
      type="button"
      className={`side-item${active ? " is-active" : ""}`}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      onClick={() => onSelect(id)}
    >
      <Icon className="side-icon" />
      {collapsed ? null : <span className="side-label">{label}</span>}
      {!collapsed && count ? <span className="side-count">{count}</span> : null}
    </button>
  );
}

// The games site's side panel: main sections, the viewer's library, then
// every genre. It collapses to an icon rail and remembers that choice.
export default function SideNav({
  active,
  genre,
  collapsed,
  onToggleCollapsed,
  onSelect,
  onGenre,
  watchCount = 0,
  recentCount = 0,
}) {
  return (
    <nav className={`side-nav solid-panel${collapsed ? " is-collapsed" : ""}`} aria-label="Browse">
      <div className="side-scroll">
        <div className="side-group">
          {MAIN.map((item) => (
            <Item key={item.id} {...item} active={!genre && active === item.id} collapsed={collapsed} onSelect={onSelect} />
          ))}
        </div>
        <div className="side-rule" aria-hidden="true" />
        <div className="side-group">
          {LIBRARY.map((item) => (
            <Item
              key={item.id}
              {...item}
              active={!genre && active === item.id}
              collapsed={collapsed}
              count={item.id === "watchlist" ? watchCount : recentCount}
              onSelect={onSelect}
            />
          ))}
        </div>
        <div className="side-rule" aria-hidden="true" />
        {collapsed ? null : <p className="side-heading">Genres</p>}
        <div className="side-group">
          {GENRES.map((item) => (
            <Item
              key={item.id}
              id={item.id}
              label={item.label}
              icon={item.icon}
              active={genre === item.id}
              collapsed={collapsed}
              onSelect={onGenre}
            />
          ))}
        </div>
      </div>
      <div className="side-foot">
        <button
          type="button"
          className="side-item"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand" : undefined}
        >
          <PanelLeftIcon className="side-icon" />
          {collapsed ? null : <span className="side-label">Collapse</span>}
        </button>
      </div>
    </nav>
  );
}

const TABS = [
  { id: "home", label: "Home", icon: HomeIcon },
  { id: "movies", label: "Movies", icon: FilmStripIcon },
  { id: "shows", label: "Shows", icon: TvIcon },
  { id: "watchlist", label: "Saved", icon: BookmarkLineIcon },
  { id: "search", label: "Search", icon: SearchLineIcon },
];

// Phones: a solid bottom bar, like the games site's.
export function MobileTabs({ active, onSelect }) {
  return (
    <nav className="mobile-tabs solid-panel" aria-label="Main">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`mobile-tab${active === id ? " is-active" : ""}`}
          aria-current={active === id ? "page" : undefined}
          onClick={() => onSelect(id)}
        >
          <Icon className="mobile-tab-icon" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export { SettingsLineIcon };
