import { Component } from "react";

const shell = {
  display: "grid",
  placeItems: "center",
  minHeight: "100dvh",
  padding: "24px",
  background:
    "radial-gradient(120% 80% at 50% -20%, rgba(232, 178, 95, 0.08), transparent 60%), #08080a",
  color: "#f6f4f1",
  fontFamily:
    'Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  textAlign: "center",
};

const panel = {
  width: "min(430px, 100%)",
  padding: "30px 26px",
  border: "1px solid rgba(255, 255, 255, 0.08)",
  borderRadius: "14px",
  background: "linear-gradient(180deg, rgba(31, 31, 34, 0.96), rgba(21, 21, 24, 0.96))",
  boxShadow: "0 40px 90px -36px rgba(0, 0, 0, 0.95)",
};

const button = {
  height: "40px",
  padding: "0 18px",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "999px",
  background: "transparent",
  color: "#f6f4f1",
  font: "inherit",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
};

// A render error anywhere in the tree used to leave a blank page until a manual
// reload. This keeps the site usable and offers a way back.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (typeof console !== "undefined") {
      console.error("math_class:network crashed", error, info?.componentStack);
    }
  }

  reset() {
    this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div style={shell}>
        <div role="alert" style={panel}>
          <h1
            style={{
              margin: "0 0 8px",
              fontFamily: '"Instrument Serif", Georgia, serif',
              fontSize: "30px",
              fontWeight: 400,
              letterSpacing: "-0.01em",
            }}
          >
            Something broke
          </h1>
          <p
            style={{
              margin: "0 0 22px",
              color: "#a6a29c",
              fontSize: "13.5px",
              lineHeight: 1.6,
            }}
          >
            The page hit an unexpected error. Your list and playback progress are
            safe on this device — try again, or reload if it keeps happening.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={this.reset}
              style={{ ...button, background: "#f6f4f1", color: "#0b0b0d" }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={button}
            >
              Reload the site
            </button>
          </div>
        </div>
      </div>
    );
  }
}
