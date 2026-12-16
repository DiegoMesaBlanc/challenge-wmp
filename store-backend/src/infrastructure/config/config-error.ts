// Names the settings at fault and never their values.
export class ConfigError extends Error {
  readonly settings: readonly string[];

  constructor(settings: readonly string[], reason?: string) {
    const detail = reason ? ` (${reason})` : '';
    super(`Invalid settings: ${settings.join(', ')}${detail}`);
    this.name = 'ConfigError';
    this.settings = settings;
  }
}
