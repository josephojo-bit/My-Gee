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
        <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4 py-8">
          <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-stone-900">Something got tangled</h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              No worries — tap below to reload this screen and pick up where you left off.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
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
