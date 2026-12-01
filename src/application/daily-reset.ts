import type { LoggerPort } from "../domain/ports/logger.ts";
import type { ResetCounterUseCase } from "./reset-counter.ts";
import { errText } from "./error-text.ts";

export function nextMidnight(from: Date): Date {
  const next = new Date(from.getTime());
  next.setHours(24, 0, 0, 0);
  return next;
}

export interface DailyResetDeps {
  resetCounter: ResetCounterUseCase;
  logger: LoggerPort;
  now: () => Date;
  beforeReset?: () => Promise<void>;
  setTimer?: (callback: () => void, ms: number) => { unref?: () => void };
  clearTimer?: (handle: { unref?: () => void }) => void;
}

export class DailyResetScheduler {
  private handle: { unref?: () => void } | undefined;

  constructor(private readonly deps: DailyResetDeps) {}

  start(): void {
    this.schedule();
  }

  stop(): void {
    if (this.handle !== undefined) {
      const clear = this.deps.clearTimer ?? ((h: { unref?: () => void }) => clearTimeout(h as NodeJS.Timeout));
      clear(this.handle);
      this.handle = undefined;
    }
  }

  private schedule(): void {
    const now = this.deps.now();
    const ms = nextMidnight(now).getTime() - now.getTime();
    const set =
      this.deps.setTimer ?? ((cb: () => void, delay: number) => setTimeout(cb, delay));
    this.handle = set(() => {
      void this.run();
    }, ms);
    this.handle.unref?.();
    this.deps.logger.info("Reinicio diario programado.", {
      inMs: ms,
      at: nextMidnight(now).toISOString(),
    });
  }

  private async run(): Promise<void> {
    try {
      if (this.deps.beforeReset !== undefined) {
        try {
          await this.deps.beforeReset();
        } catch (error) {
          this.deps.logger.error("Error en el gancho previo al reinicio diario.", {
            error: errText(error),
          });
        }
      }
      await this.deps.resetCounter.execute();
      this.deps.logger.info("Reinicio diario ejecutado.");
    } catch (error) {
      this.deps.logger.error("Error en el reinicio diario.", {
        error: errText(error),
      });
    } finally {
      this.schedule();
    }
  }
}
