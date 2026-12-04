import { describe, expect, it, vi } from "vitest";
import { NotifyFail2banEventsUseCase } from "../../src/application/notify-fail2ban-events.ts";
import { getTelegramMessages } from "../../src/infrastructure/telegram/message-format.ts";
import { getDiscordMessages } from "../../src/infrastructure/discord/message-format.ts";
import { createTestLogger, FakeNotifier, InMemoryCounterStore } from "../test/helpers.ts";

type Deps = ConstructorParameters<typeof NotifyFail2banEventsUseCase>[0];

const NOW = new Date(2026, 9, 10, 14, 23, 11);

function buildBatch(overrides: Partial<Deps> = {}) {
  const notifier = new FakeNotifier();
  const counterStore = new InMemoryCounterStore();
  const logger = createTestLogger();
  const timers: Array<{ callback: () => void; ms: number }> = [];
  const useCase = new NotifyFail2banEventsUseCase({
    notifier,
    counterStore,
    messages: getTelegramMessages("es"),
    logger,
    repeatOffenderJails: new Set(["recidive"]),
    ignoreJails: new Set(),
    ignoreIps: new Set(),
    suppressShutdownFlush: true,
    now: () => NOW,
    notifyMode: "batch",
    batchWindowSec: 3600,
    batchShowIps: false,
    batchMaxEvents: 0,
    instantJails: new Set(),
    notifyUnbans: "count",
    setTimer: (callback, ms) => {
      timers.push({ callback, ms });
      return { unref: () => undefined };
    },
    clearTimer: () => undefined,
    ...overrides,
  });
  return { notifier, counterStore, logger, useCase, timers };
}

const banLine = (ip: string, jail = "sshd") =>
  `2026-10-10 14:23:11,000 fail2ban.actions [1]: NOTICE [${jail}] Ban ${ip}`;
const unbanLine = (ip: string, jail = "sshd") =>
  `2026-10-10 14:23:11,000 fail2ban.actions [1]: NOTICE [${jail}] Unban ${ip}`;

describe("NotifyFail2banEventsUseCase (batch)", () => {
  it("encola y el flush envía un resumen de una sola línea", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.5") });
    expect(ctx.notifier.sent).toHaveLength(0);

    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toBe("📊 Última hora · 🔒 2 bloqueos (sshd 2)");
    expect(ctx.notifier.sent[0]?.text).not.toContain("\n");
  });

  it("actualiza el contador UNA vez por lote y con todos los bans", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.1.1.1") });
    await ctx.useCase.handle({ kind: "line", raw: banLine("2.2.2.2", "recidive") });
    await ctx.useCase.handle({ kind: "line", raw: unbanLine("3.3.3.3") });
    await ctx.useCase.flush();

    expect(ctx.counterStore.saves).toHaveLength(1);
    expect(ctx.counterStore.state.daily).toBe(1);
    expect(ctx.counterStore.state.repeatOffenders).toBe(1);
  });

  it("ventana vacía no envía nada", async () => {
    const ctx = buildBatch();
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(0);
    expect(ctx.counterStore.saves).toHaveLength(0);
  });

  it("NOTIFY_INSTANT_JAILS salta el lote y no se recuenta", async () => {
    const ctx = buildBatch({ instantJails: new Set(["sshd"]) });
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4", "sshd") });
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("ha sido <b>bloqueada</b>");

    await ctx.useCase.handle({ kind: "line", raw: banLine("9.9.9.9", "apache") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(2);
    expect(ctx.notifier.sent[1]?.text).toBe("📊 Última hora · 🔒 1 bloqueo (apache 1)");
    expect(ctx.counterStore.state.daily).toBe(2);
  });

  it("BATCH_MAX_EVENTS envía antes de tiempo", async () => {
    const ctx = buildBatch({ batchMaxEvents: 2 });
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.1.1.1") });
    expect(ctx.notifier.sent).toHaveLength(0);
    await ctx.useCase.handle({ kind: "line", raw: banLine("2.2.2.2") });
    await vi.waitFor(() => {
      expect(ctx.notifier.sent).toHaveLength(1);
    });
    expect(ctx.notifier.sent[0]?.text).toContain("🔒 2 bloqueos");
  });

  it("los filtros se aplican antes de encolar", async () => {
    const ctx = buildBatch({
      ignoreJails: new Set(["sshd"]),
      ignoreIps: new Set(["9.9.9.9"]),
    });
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4", "sshd") });
    await ctx.useCase.handle({ kind: "line", raw: banLine("9.9.9.9", "apache") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(0);
  });

  it("la supresión del flush de apagado se aplica antes de encolar", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: "Stopping all jails" });
    await ctx.useCase.handle({ kind: "line", raw: unbanLine("1.2.3.4") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(0);
  });

  it("rotation sigue siendo instantáneo en modo batch", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "rotation", reason: "size" });
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("Rotación de log");
  });

  it("NOTIFY_UNBANS=off omite los unbans y solo-unbans no envía", async () => {
    const ctx = buildBatch({ notifyUnbans: "off" });
    await ctx.useCase.handle({ kind: "line", raw: unbanLine("1.2.3.4") });
    await ctx.useCase.handle({ kind: "line", raw: banLine("5.5.5.5") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).not.toContain("🌐");

    const only = buildBatch({ notifyUnbans: "off" });
    await only.useCase.handle({ kind: "line", raw: unbanLine("1.2.3.4") });
    await only.useCase.flush();
    expect(only.notifier.sent).toHaveLength(0);
  });

  it("si el envío falla NO actualiza el contador y reintenta en la siguiente ventana", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    let calls = 0;
    const real = ctx.notifier.sendMessage.bind(ctx.notifier);
    ctx.notifier.sendMessage = async (...args) => {
      calls += 1;
      if (calls === 1) throw new Error("boom");
      return real(...args);
    };

    await ctx.useCase.flush();
    expect(ctx.counterStore.saves).toHaveLength(0);
    expect(ctx.logger.messagesOf("error")).toContain(
      "Error enviando el resumen del lote; se reintentará.",
    );

    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.counterStore.saves).toHaveLength(1);
    expect(ctx.counterStore.state.daily).toBe(1);
  });

  it("programa el flush al fin de la ventana alineada y lo reprograma", async () => {
    const ctx = buildBatch();
    ctx.useCase.start();
    expect(ctx.timers).toHaveLength(1);
    expect(ctx.timers[0]?.ms).toBe((36 * 60 + 49) * 1000);

    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    ctx.timers[0]?.callback();
    await vi.waitFor(() => {
      expect(ctx.notifier.sent).toHaveLength(1);
    });
    await vi.waitFor(() => {
      expect(ctx.timers.length).toBeGreaterThanOrEqual(2);
    });
    expect(ctx.notifier.sent[0]?.text).toContain("📊 Última hora");
    ctx.useCase.stop();
  });

  it("flush() sirve para vaciar al parar", async () => {
    const ctx = buildBatch();
    ctx.useCase.start();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    await ctx.useCase.flush();
    ctx.useCase.stop();
    expect(ctx.notifier.sent).toHaveLength(1);
  });

  it("los eventos que llegan durante el envío salen en el siguiente resumen (una vez cada uno)", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const reachedGate = new Promise<void>((resolve) => {
      reached = resolve;
    });
    const real = ctx.notifier.sendMessage.bind(ctx.notifier);
    let first = true;
    ctx.notifier.sendMessage = async (...args) => {
      if (first) {
        first = false;
        reached();
        await gate;
      }
      return real(...args);
    };

    const flushing = ctx.useCase.flush();
    await reachedGate;
    await ctx.useCase.handle({ kind: "line", raw: banLine("5.6.7.8") });
    release();
    await flushing;

    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("🔒 1 bloqueo");

    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(2);
    expect(ctx.notifier.sent[1]?.text).toContain("🔒 1 bloqueo");
    expect(ctx.counterStore.saves).toHaveLength(2);
    expect(ctx.counterStore.state.daily).toBe(2);
  });

  it("flushes concurrentes se serializan: ni duplican ni pierden", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    await ctx.useCase.handle({ kind: "line", raw: banLine("5.6.7.8") });

    await Promise.all([ctx.useCase.flush(), ctx.useCase.flush()]);

    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("🔒 2 bloqueos");
    expect(ctx.counterStore.saves).toHaveLength(1);
    expect(ctx.counterStore.state.daily).toBe(2);
  });

  it("timer de ventana y flush externo a la vez envían el resumen una sola vez", async () => {
    const ctx = buildBatch();
    ctx.useCase.start();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    ctx.timers[0]?.callback();
    await ctx.useCase.flush();
    await vi.waitFor(() => {
      expect(ctx.timers.length).toBeGreaterThanOrEqual(2);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.counterStore.saves).toHaveLength(1);
    ctx.useCase.stop();
  });

  it("el resumen del timer lleva la cabecera Última hora", async () => {
    let current = new Date(2026, 9, 10, 10, 0, 0);
    const ctx = buildBatch({ now: () => current });
    ctx.useCase.start();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    current = new Date(2026, 9, 10, 11, 0, 0);
    ctx.timers[0]?.callback();
    await vi.waitFor(() => {
      expect(ctx.notifier.sent).toHaveLength(1);
    });
    expect(ctx.notifier.sent[0]?.text).toContain("📊 Última hora");
    ctx.useCase.stop();
  });

  it("(iv) fallo de envío: el reintento de la ventana siguiente conserva los eventos", async () => {
    let current = new Date(2026, 9, 10, 10, 0, 0);
    const ctx = buildBatch({ now: () => current });
    ctx.useCase.start();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    let calls = 0;
    const real = ctx.notifier.sendMessage.bind(ctx.notifier);
    ctx.notifier.sendMessage = async (...args) => {
      calls += 1;
      if (calls === 1) throw new Error("boom");
      return real(...args);
    };

    current = new Date(2026, 9, 10, 11, 0, 0);
    ctx.timers[0]?.callback();
    await vi.waitFor(() => {
      expect(ctx.logger.messagesOf("error")).toContain(
        "Error enviando el resumen del lote; se reintentará.",
      );
    });
    expect(ctx.notifier.sent).toHaveLength(0);
    expect(ctx.counterStore.saves).toHaveLength(0);

    current = new Date(2026, 9, 10, 12, 0, 0);
    ctx.timers[1]?.callback();
    await vi.waitFor(() => {
      expect(ctx.notifier.sent).toHaveLength(1);
    });
    expect(ctx.notifier.sent[0]?.text).toContain("📊 Última hora");
    expect(ctx.counterStore.state.daily).toBe(1);
    ctx.useCase.stop();
  });

  it("(vi) pre-reset de medianoche + timer simultáneos → un solo envío", async () => {
    let current = new Date(2026, 9, 10, 23, 0, 0);
    const ctx = buildBatch({ now: () => current });
    ctx.useCase.start();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });

    current = new Date(2026, 9, 11, 0, 0, 0);
    ctx.timers[0]?.callback();
    await ctx.useCase.flush();
    await vi.waitFor(() => {
      expect(ctx.timers.length).toBeGreaterThanOrEqual(2);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("📊 Última hora");
    ctx.useCase.stop();
  });

  it("(vii) ventana vacía no envía nada", async () => {
    let current = new Date(2026, 9, 10, 10, 0, 0);
    const ctx = buildBatch({ now: () => current });
    ctx.useCase.start();

    current = new Date(2026, 9, 10, 11, 0, 0);
    ctx.timers[0]?.callback();
    await vi.waitFor(() => {
      expect(ctx.timers.length).toBeGreaterThanOrEqual(2);
    });
    expect(ctx.notifier.sent).toHaveLength(0);

    current = new Date(2026, 9, 10, 11, 30, 0);
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent).toHaveLength(1);
    expect(ctx.notifier.sent[0]?.text).toContain("📊 Última hora");
    ctx.useCase.stop();
  });

  it("el resumen va sin teclado: el destino lo pone el adaptador", async () => {
    const ctx = buildBatch();
    await ctx.useCase.handle({ kind: "line", raw: banLine("1.2.3.4") });
    await ctx.useCase.flush();
    expect(ctx.notifier.sent[0]?.options).toBeUndefined();
  });

  it("un resumen de Discord usa el límite de 2000 caracteres", async () => {
    const ctx = buildBatch({ messages: getDiscordMessages("es"), batchShowIps: true });
    for (let index = 0; index < 200; index += 1) {
      await ctx.useCase.handle({ kind: "line", raw: banLine(`10.9.9.${index + 1}`) });
    }
    await ctx.useCase.flush();

    expect(ctx.notifier.sent.length).toBeGreaterThan(1);
    for (const sent of ctx.notifier.sent) {
      expect(sent.text.length).toBeLessThanOrEqual(2000);
    }
    const joined = ctx.notifier.sent.map((sent) => sent.text).join("\n");
    expect(joined.match(/\|\|10\.9\.9\./g)).toHaveLength(200);
  });
});
