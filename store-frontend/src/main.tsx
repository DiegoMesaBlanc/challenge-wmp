import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { ErrorBoundary } from './app/error-boundary/error-boundary';
import './app/styles/global.css';
import { ConfigError } from './shared/config/config-error/config-error';

const container = document.getElementById('root');
if (!container) throw new ConfigError('The page has no root element');

createRoot(container).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
