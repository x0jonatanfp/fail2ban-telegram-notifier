import type { CounterState } from "../entities/counter-state.ts";

export function applyBan(
  state: CounterState,
  jail: string,
  repeatOffenderJails: ReadonlySet<string>,
  at: string,
): CounterState {
  if (repeatOffenderJails.has(jail)) {
    return { ...state, repeatOffenders: state.repeatOffenders + 1, last: at };
  }
  return { ...state, daily: state.daily + 1, last: at };
}

export function applyReset(state: CounterState, at: string): CounterState {
  return {
    daily: 0,
    repeatOffenders: state.repeatOffenders,
    total: state.total + state.daily,
    last: at,
  };
}
