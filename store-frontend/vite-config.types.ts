// The two modules the production build loads through Vite to check the
// settings with the same rules the app uses when it starts.
export type ReadAppConfigModule =
  typeof import('./src/app/config/read-app-config/read-app-config');

export type ConfigErrorModule =
  typeof import('./src/shared/config/config-error/config-error');
