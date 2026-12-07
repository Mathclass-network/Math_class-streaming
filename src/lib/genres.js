import {
  CompassIcon,
  GhostIcon,
  HeartIcon,
  KeyholeIcon,
  MasksIcon,
  PaletteIcon,
  PulseIcon,
  RocketIcon,
  SirenIcon,
  SmileIcon,
  WandIcon,
  ZapIcon,
} from "../components/NavIcons.jsx";

// Genres the side nav (and the chip row on phones) can open. Names match the
// catalog's genre filter exactly. `hue` tints the genre page header.
export const GENRES = [
  { id: "Action", label: "Action", icon: ZapIcon, hue: 18 },
  { id: "Adventure", label: "Adventure", icon: CompassIcon, hue: 150 },
  { id: "Comedy", label: "Comedy", icon: SmileIcon, hue: 48 },
  { id: "Crime", label: "Crime", icon: SirenIcon, hue: 0 },
  { id: "Drama", label: "Drama", icon: MasksIcon, hue: 280 },
  { id: "Fantasy", label: "Fantasy", icon: WandIcon, hue: 265 },
  { id: "Horror", label: "Horror", icon: GhostIcon, hue: 350 },
  { id: "Mystery", label: "Mystery", icon: KeyholeIcon, hue: 220 },
  { id: "Romance", label: "Romance", icon: HeartIcon, hue: 330 },
  { id: "Sci-Fi", label: "Sci-Fi", icon: RocketIcon, hue: 195 },
  { id: "Thriller", label: "Thriller", icon: PulseIcon, hue: 10 },
  { id: "Animation", label: "Animation", icon: PaletteIcon, hue: 95 },
];

export function genreById(id) {
  return GENRES.find((genre) => genre.id === id) || null;
}
