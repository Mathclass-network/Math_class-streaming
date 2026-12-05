import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import AdNet from "./components/AdNet.jsx";
import "./styles/base.css";
import "./styles/player.css";
import "./styles/panels.css";
import "./styles/settings.css";
import "./styles/editorial.css";
import "./styles/polish.css";
import "./styles/footer.css";
import "./styles/refine.css";
import "./styles/ads.css";
import "./styles/adnet.css";
import "./styles/search.css";
import "./styles/nav.css";
import "./styles/glass.css";
import "./styles/browse-glass.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        registration.update().catch(() => {});
      })
      .catch(() => {});
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <AdNet />
    </ErrorBoundary>
  </StrictMode>
);
