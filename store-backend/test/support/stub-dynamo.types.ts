import type { IncomingHttpHeaders } from 'node:http';

// "hang" never answers; "stall" sends the headers and never finishes the body.
export type StubReply =
  | {
      readonly status: number;
      readonly body: object | string;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | 'hang'
  | 'stall';

export interface ReceivedRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

export interface StubServer {
  readonly endpoint: string;
  readonly reply: (...replies: readonly StubReply[]) => void;
  readonly close: () => Promise<void>;
}

export interface StubRequest {
  readonly operation: string;
  readonly body: Record<string, unknown>;
}

export interface StubDynamo extends StubServer {
  readonly requests: readonly StubRequest[];
}
