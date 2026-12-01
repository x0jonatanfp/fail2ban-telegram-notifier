export interface BatchWindow {
  start: Date;
  end: Date;
}

export function windowFor(now: Date, windowSec: number): BatchWindow {
  const midnight = new Date(now.getTime());
  midnight.setHours(0, 0, 0, 0);
  const windowMs = windowSec * 1000;
  const elapsed = now.getTime() - midnight.getTime();
  const clamped = Math.min(Math.max(elapsed, 0), 86400 * 1000);
  const index = Math.min(Math.floor(clamped / windowMs), Math.ceil(86400 / windowSec) - 1);
  const start = new Date(midnight.getTime() + index * windowMs);
  return { start, end: new Date(start.getTime() + windowMs) };
}

export function msUntilWindowEnd(now: Date, windowSec: number): number {
  return Math.max(windowFor(now, windowSec).end.getTime() - now.getTime(), 0);
}
