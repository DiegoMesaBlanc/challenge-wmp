// The part of a fetch response the client reads, so a test can supply it.
export interface FetchResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

export type FetchLike = (
  url: string,
  init: RequestInit,
) => Promise<FetchResponse>;

export interface HttpClientOptions {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetchFn?: FetchLike;
  // Reads the error code out of a failed answer, which differs by server.
  readonly readErrorCode?: (body: unknown) => string | undefined;
}

export interface HttpClient {
  get(segments: readonly string[]): Promise<unknown>;
  post(segments: readonly string[], body: unknown): Promise<unknown>;
}
