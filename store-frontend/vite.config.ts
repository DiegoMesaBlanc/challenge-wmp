import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, runnerImport } from 'vite';

type ReadAppConfig =
  typeof import('./src/app/config/read-app-config/read-app-config');
type ConfigErrorModule =
  typeof import('./src/shared/config/config-error/config-error');

export default defineConfig(async ({ mode }) => {
  // A production build with a wrong setting would publish a page that cannot
  // start, so the build stops instead. The checker is the one the app uses at
  // start-up, loaded through Vite so it is not a second copy of the rules.
  if (mode === 'production') {
    const [{ module: settings }, { module: errors }] = await Promise.all([
      runnerImport<ReadAppConfig>(
        './src/app/config/read-app-config/read-app-config.ts',
      ),
      runnerImport<ConfigErrorModule>(
        './src/shared/config/config-error/config-error.ts',
      ),
    ]);
    const result = settings.readAppConfig({
      ...loadEnv(mode, process.cwd(), 'VITE_'),
      DEV: false,
    });
    if (!result.ok) throw new errors.ConfigError(result.problem);
  }
  return { plugins: [react()] };
});
