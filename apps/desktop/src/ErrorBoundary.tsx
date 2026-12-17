// ErrorBoundary.tsx — if a mode (Flow or Arcade) crashes, shows a reload button instead of
// blanking the whole app; "Reload mode" resets the boundary.
import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  title: string;
  retryLabel: string;
}

interface ErrorBoundaryState {
  error: Error | null;
  attempt: number;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[rafale] mode crashed:', error, info.componentStack);
  }

  private retry = (): void => {
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));
  };

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <div className="rf-mode-error" role="alert">
          <h2>{this.props.title}</h2>
          <p>{this.state.error.message}</p>
          <button type="button" className="rf-btn rf-btn-primary" onClick={this.retry}>
            {this.props.retryLabel}
          </button>
        </div>
      );
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
