const DAY_IN_SECONDS = 86_400;

const secondsAfter = (now: Date, seconds: number): number =>
  Math.floor(now.getTime() / 1000) + seconds;

export const pendingExpiry = (now: Date): number =>
  secondsAfter(now, DAY_IN_SECONDS);

export const finalExpiry = (now: Date): number =>
  secondsAfter(now, 90 * DAY_IN_SECONDS);
