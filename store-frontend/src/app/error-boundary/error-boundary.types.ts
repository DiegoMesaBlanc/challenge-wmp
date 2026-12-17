import type { ReactNode } from 'react';

export interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

export interface ErrorBoundaryState {
  readonly hasError: boolean;
}
