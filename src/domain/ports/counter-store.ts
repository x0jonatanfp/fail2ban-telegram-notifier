import type { CounterState } from "../entities/counter-state.ts";

export interface CounterStorePort {
  load(): Promise<CounterState>;
  save(state: CounterState): Promise<void>;
}
