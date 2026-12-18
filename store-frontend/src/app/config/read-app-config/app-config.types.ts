// The settings of the build the app reads when it starts. DEV is set by Vite.
export interface AppEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_GATEWAY_ORIGINS?: string;
  readonly DEV: boolean;
}

// The settings checked, or the one problem that stops the app from starting.
export type AppConfigResult =
  | { readonly ok: true; readonly config: AppConfig }
  | { readonly ok: false; readonly problem: string };

export interface AppConfig {
  // The backend every call goes to.
  readonly apiUrl: string;
  // The only origins the payment gateway may have; the card goes there.
  readonly gatewayOrigins: readonly string[];
}
