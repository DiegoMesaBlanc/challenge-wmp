// Every time limit of one request, in one place. The function timeout is the
// outer bound; each other limit is a share of it. FUNCTION_TIMEOUT_MS has to
// match `Timeout` in template.yaml (time-budgets.spec.ts checks it).
const FUNCTION_TIMEOUT_MS = 20_000;
// The last two seconds of the function timeout are left to send the answer.
const ANSWER_MARGIN_MS = 2000;

export const TIME_BUDGET = {
  FUNCTION_TIMEOUT_MS,
  // What a request may spend before it must answer.
  REQUEST_MS: FUNCTION_TIMEOUT_MS - ANSWER_MARGIN_MS,
  // The most one charge may take to send, and the most a request may have
  // spent before it starts to submit one.
  GATEWAY_SEND_MS: 8000,
  SUBMIT_MS: 8000,
  // The most a lookup of a charge at the gateway may take.
  GATEWAY_LOOKUP_MS: 5000,
  // The whole of one database or parameter-store call, retries included.
  DEPENDENCY_CALL_MS: 4000,
  // Bounds of one attempt of such a call.
  ATTEMPT_CONNECT_MS: 1000,
  ATTEMPT_REQUEST_MS: 1500,
  // A reservation nobody submitted is released after this long: more than the
  // function timeout, so no request can still be submitting.
  UNCLAIMED_RELEASE_MS: 30_000,
} as const;
