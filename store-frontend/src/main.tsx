import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import { App } from './app/app';
import { ConfigProblem } from './app/config-problem/config-problem';
import { readAppConfig } from './app/config/read-app-config/read-app-config';
import { ErrorBoundary } from './app/error-boundary/error-boundary';
import { createAppStore } from './app/store/create-app-store/create-app-store';
import './app/styles/global.css';
import { ConfigError } from './shared/config/config-error/config-error';

const container = document.getElementById('root');
if (!container) throw new ConfigError('The page has no root element');

const settings = readAppConfig(import.meta.env);
createRoot(container).render(
  settings.ok ? (
    <ErrorBoundary>
      <Provider store={createAppStore(settings.config, import.meta.env.DEV)}>
        <App />
      </Provider>
    </ErrorBoundary>
  ) : (
    <ConfigProblem message={settings.problem} />
  ),
);
