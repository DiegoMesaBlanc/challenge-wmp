import { Component } from 'react';

import styles from './error-boundary.module.css';
import type {
  ErrorBoundaryProps,
  ErrorBoundaryState,
} from './error-boundary.types';

// React only catches render errors in a class component, so this is one.
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError = (): ErrorBoundaryState => ({
    hasError: true,
  });

  private readonly retry = () => this.setState({ hasError: false });

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className={styles.fallback} role="alert">
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={styles.message}>
          The page could not be shown. Your purchase is not affected.
        </p>
        <button className={styles.retry} type="button" onClick={this.retry}>
          Try again
        </button>
      </div>
    );
  }
}
