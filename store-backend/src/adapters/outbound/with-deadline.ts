// Runs an operation with a signal that aborts after the limit, and always
// stops the timer. Every outbound call that has a deadline goes through here.
export const withDeadline = async <T>(
  limitMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), limitMs);

  try {
    return await operation(controller.signal);
  } finally {
    clearTimeout(timeoutId);
  }
};
