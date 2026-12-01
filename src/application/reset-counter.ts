import type { CounterState } from "../domain/entities/counter-state.ts";
import type { NotifierPort } from "../domain/ports/notifier.ts";
import type { CounterStorePort } from "../domain/ports/counter-store.ts";
import type { LoggerPort } from "../domain/ports/logger.ts";
import type { MessageTemplates } from "../domain/services/message-format.ts";
import { applyReset } from "../domain/services/counter-rules.ts";
import { formatLocalTime } from "../domain/services/format-time.ts";

export interface ResetCounterDeps {
  notifier: NotifierPort;
  counterStore: CounterStorePort;
  messages: MessageTemplates;
  logger: LoggerPort;
  chatId: string;
  threadId?: number;
  now: () => Date;
}

export interface ResetCounterResult {
  previous: CounterState;
  next: CounterState;
}

export class ResetCounterUseCase {
  constructor(private readonly deps: ResetCounterDeps) {}

  async execute(): Promise<ResetCounterResult> {
    const previous = await this.deps.counterStore.load();
    const at = formatLocalTime(this.deps.now());
    const next = applyReset(previous, at);
    await this.deps.counterStore.save(next);

    await this.deps.notifier.sendMessage(
      this.deps.chatId,
      this.deps.messages.resetTitle(),
      {
        replyMarkup: this.deps.messages.resetKeyboard({
          daily: previous.daily,
          repeatOffenders: previous.repeatOffenders,
          total: next.total,
        }),
        ...(this.deps.threadId !== undefined ? { threadId: this.deps.threadId } : {}),
      },
    );

    this.deps.logger.info("Contador reiniciado.", {
      daily: next.daily,
      repeatOffenders: next.repeatOffenders,
      total: next.total,
    });
    return { previous, next };
  }
}
