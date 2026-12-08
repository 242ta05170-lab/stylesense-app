import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string };
      if (parsed?.error) message = parsed.error;
    } catch {
      // keep raw message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('StyleSense ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] text-[#232120] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E5DDD3] bg-white p-8 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#9E5E64]/10 text-[#9E5E64] flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#232120]">
              We hit a quick snag
            </h1>
            <p className="text-sm text-[#6E5D53] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#232120] text-[#FAF8F5] text-sm font-medium hover:bg-[#3A3533] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Return to StyleSense
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
