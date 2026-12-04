import { describe, expect, it } from "vitest";
import { ResetCounterUseCase } from "../../src/application/reset-counter.ts";
import { getTelegramMessages } from "../../src/infrastructure/telegram/message-format.ts";
import { createTestLogger, FakeNotifier, InMemoryCounterStore } from "../test/helpers.ts";

describe("ResetCounterUseCase", () => {
  it("acumula total, pone daily a 0 y muestra los valores previos", async () => {
    const notifier = new FakeNotifier();
    const counterStore = new InMemoryCounterStore({
      daily: 3,
      repeatOffenders: 2,
      total: 10,
      last: "09:00:00",
    });
    const useCase = new ResetCounterUseCase({
      notifier,
      counterStore,
      messages: getTelegramMessages("es"),
      logger: createTestLogger(),
      now: () => new Date(2026, 9, 10, 0, 0, 0),
    });

    const result = await useCase.execute();

    expect(result.next).toEqual({
      daily: 0,
      repeatOffenders: 2,
      total: 13,
      last: "00:00:00",
    });
    expect(counterStore.state).toEqual(result.next);
    expect(notifier.sent[0]?.text).toBe("<b>🔄 ¡CONTADOR REINICIADO!</b>");
    expect(notifier.sent[0]?.options?.keyboard).toEqual({
      rows: [
        [{ label: "📊 Diarios: 3", id: "noop" }],
        [{ label: "🚫 Reincidentes: 2", id: "noop" }],
        [{ label: "🔒 Totales: 13", id: "noop" }],
      ],
    });
  });
});
