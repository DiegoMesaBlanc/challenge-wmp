const TRANSACTION_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// What was saved comes from the browser storage, so it is checked before use.
// The backend only knows ids made by the browser with randomUUID.
export const isSavedTransactionId = (value: unknown): value is string =>
  typeof value === 'string' && TRANSACTION_ID.test(value);
