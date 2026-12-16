// "hang" leaves the request unanswered until the client gives up.
export type StubReply =
  { readonly status: number; readonly body: object } | 'hang';

export interface StubRequest {
  readonly operation: string;
  readonly body: Record<string, unknown>;
}

export interface StubDynamo {
  readonly endpoint: string;
  readonly requests: readonly StubRequest[];
  readonly reply: (...replies: readonly StubReply[]) => void;
  readonly close: () => Promise<void>;
}
