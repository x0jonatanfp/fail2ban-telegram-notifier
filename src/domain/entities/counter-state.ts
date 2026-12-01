export interface CounterState {
  daily: number;
  repeatOffenders: number;
  total: number;
  last: string | null;
}

export function emptyCounterState(): CounterState {
  return { daily: 0, repeatOffenders: 0, total: 0, last: null };
}
