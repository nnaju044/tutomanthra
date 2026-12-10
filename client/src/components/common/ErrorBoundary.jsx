import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error,
          reset: () => this.setState({ hasError: false, error: null }),
        });
      }
      return (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-center space-y-2">
          <p className="text-xs font-bold text-red-700">
            {this.props.fallbackMessage ||
              'Something went wrong while rendering this section.'}
          </p>
          {this.state.error?.message && (
            <p className="text-[11px] font-mono text-red-600/90 break-words max-w-lg mx-auto">
              {this.state.error.message}
            </p>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-3 py-1.5 rounded-lg bg-[#FFBE91] text-xs font-bold text-[#292929] cursor-pointer"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
