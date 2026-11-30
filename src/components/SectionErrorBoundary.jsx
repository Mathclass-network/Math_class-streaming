import { Component } from "react";

/**
 * Isolated error boundary for individual sections / shelves.
 * If one shelf or section encounters an error, only that section fails with a retry option,
 * allowing the rest of the application to stay completely operational and stable.
 */
export default class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (typeof console !== "undefined") {
      console.warn(
        `[SectionErrorBoundary] Section "${this.props.title || "Section"}" caught an error:`,
        error,
        info?.componentStack
      );
    }
  }

  reset() {
    this.setState({ hasError: false, error: null });
    this.props.onRetry?.();
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback({
          error: this.state.error,
          reset: this.reset,
        });
      }

      return (
        <section
          className="row section-isolated-fallback"
          style={{ "--i": this.props.index || 0 }}
        >
          <div className="shelf-head">
            <div className="shelf-heading">
              <h2>{this.props.title || "Section"}</h2>
            </div>
          </div>
          <div
            className="shelf-message"
            style={{
              padding: "24px 20px",
              background: "rgba(255, 255, 255, 0.02)",
              borderRadius: "12px",
              border: "1px solid rgba(255, 255, 255, 0.05)",
              margin: "12px 0",
            }}
          >
            <p>This part could not load right now.</p>
            <button type="button" className="text-btn" onClick={this.reset}>
              Try again
            </button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
