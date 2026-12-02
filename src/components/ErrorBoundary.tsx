import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertCircle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled gracefully by fallback UI
  }

  handleRetry = () => {
    this.setState({hasError: false});
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--mg-bg)] px-4 py-8">
          <div className="w-full max-w-md rounded-3xl border border-[var(--mg-border)] bg-[var(--mg-surface)] p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-[#4B330C] dark:text-[#FBBF24]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[var(--mg-ink)]">Something got tangled</h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted)]">
              No worries — tap below to reload this screen and pick up where you left off.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
