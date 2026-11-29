import { createPortal } from "react-dom";

// The header bar carries a backdrop-filter, which makes it the containing block
// for fixed-position children. Overlays rendered inside it (the settings sheet,
// toasts) would be stuck inside the bar, so they render into <body> instead.
export default function Portal({ children }) {
  if (typeof document === "undefined" || !document.body) return null;
  return createPortal(children, document.body);
}
