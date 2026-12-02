import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './states/ErrorState';

type Props = { children: ReactNode; fallback?: (reset: () => void) => ReactNode };
type State = { failed: boolean };

/**
 * Catches errors thrown while drawing the screens below it, so a bug shows a calm message and a
 * retry button instead of a blank or crashed app. Errors are written to the developer console
 * only; nothing is sent anywhere.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (__DEV__) console.error('Screen error:', error, info.componentStack);
  }

  private reset = () => this.setState({ failed: false });

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return this.props.fallback ? this.props.fallback(this.reset) : <ErrorState onAction={this.reset} />;
  }
}
