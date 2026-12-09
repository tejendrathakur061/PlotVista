import { Component } from 'react';

/**
 * Stage 8: keeps a map failure from taking down the search page. If the map
 * module fails to load (lazy chunk error) or throws while rendering, this shows
 * the same message the tile overlay uses; the results list is untouched.
 */
export default class MapErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.warn('[MapErrorBoundary] map failed to render:', error?.message);
    }
  }

  reset() {
    this.setState({ hasError: false });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-100 px-6 text-center sm:h-[380px] xl:h-[560px]"
        >
          <p className="max-w-xs text-sm font-medium text-neutral-900">
            Map is currently unavailable. Search results are shown below.
          </p>
          <button
            type="button"
            onClick={this.reset}
            className="h-9 rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
