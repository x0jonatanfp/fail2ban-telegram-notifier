import type { LogEvent } from "../domain/ports/event-source.ts";
import type { NotifierPort } from "../domain/ports/notifier.ts";
import type { CounterStorePort } from "../domain/ports/counter-store.ts";
import type { LoggerPort } from "../domain/ports/logger.ts";
import type { MessageTemplates } from "../domain/services/message-format.ts";
import { parseFail2banLine } from "../domain/services/parse-fail2ban-line.ts";
import { ShutdownSuppressor } from "../domain/services/shutdown-suppressor.ts";
import { applyBan } from "../domain/services/counter-rules.ts";
import { formatLocalTime } from "../domain/services/format-time.ts";
import { windowFor, type BatchWindow } from "../domain/services/batch-window.ts";
import { BatchBuffer } from "../domain/services/batch-buffer.ts";
import { formatBatchSummary, type NotifyUnbansMode } from "../domain/services/batch-summary.ts";
import { errText } from "./error-text.ts";

export type NotifyMode = "instant" | "batch";

export interface NotifyFail2banEventsDeps {
  notifier: NotifierPort;
  counterStore: CounterStorePort;
  messages: MessageTemplates;
  logger: LoggerPort;
  chatId: string;
  threadId?: number;
  repeatOffenderJails: ReadonlySet<string>;
  ignoreJails: ReadonlySet<string>;
  ignoreIps: ReadonlySet<string>;
  suppressShutdownFlush: boolean;
  now: () => Date;
  notifyMode?: NotifyMode;
  batchWindowSec?: number;
  batchShowIps?: boolean;
  batchMaxEvents?: number;
  instantJails?: ReadonlySet<string>;
  notifyUnbans?: NotifyUnbansMode;
  setTimer?: (callback: () => void, ms: number) => { unref?: () => void };
  clearTimer?: (handle: { unref?: () => void }) => void;
}

export class NotifyFail2banEventsUseCase {
  private readonly suppressor = new ShutdownSuppressor();
  private readonly buffer = new BatchBuffer();
  private window: BatchWindow | undefined;
  private timer: { unref?: () => void } | undefined;
  private flushTail: Promise<void> = Promise.resolve();

  constructor(private readonly deps: NotifyFail2banEventsDeps) {}

  private get mode(): NotifyMode {
    return this.deps.notifyMode ?? "instant";
  }

  start(): void {
    if (this.mode !== "batch" || this.timer !== undefined) return;
    this.window = windowFor(this.deps.now(), this.deps.batchWindowSec ?? 3600);
    this.scheduleLocked();
  }

  stop(): void {
    if (this.timer !== undefined) {
      const clear =
        this.deps.clearTimer ?? ((h: { unref?: () => void }) => clearTimeout(h as NodeJS.Timeout));
      clear(this.timer);
      this.timer = undefined;
    }
  }

  async flush(): Promise<void> {
    if (this.mode !== "batch") return;
    await this.enqueueFlush();
  }

  async handle(event: LogEvent): Promise<void> {
    if (event.kind === "rotation") {
      await this.sendRotation(event.reason);
      return;
    }
    const line = event.raw;

    if (this.deps.suppressShutdownFlush) {
      const marker = this.suppressor.observeMarker(line);
      if (marker !== null) {
        this.deps.logger.info(
          marker === "shutdown"
            ? "fail2ban apagándose: suprimiendo unbans del flush."
            : "fail2ban arrancando: se reanudan los avisos.",
          { marker },
        );
        return;
      }
    }

    const entry = parseFail2banLine(line);
    if (entry === null) return;

    if (entry.action === "Ban") {
      this.suppressor.reactivate();
      if (this.isIgnored(entry.jail, entry.ip)) {
        this.deps.logger.info("Ban ignorado por filtro.", {
          jail: entry.jail,
          ip: entry.ip,
        });
        return;
      }
      if (this.mode === "batch" && (this.deps.instantJails?.has(entry.jail) ?? false)) {
        await this.sendBan(entry.ip, entry.jail);
        return;
      }
      if (this.mode === "batch") {
        this.enqueueBan(entry.ip, entry.jail);
        return;
      }
      await this.sendBan(entry.ip, entry.jail);
      return;
    }

    if (entry.action === "Unban") {
      if (this.deps.suppressShutdownFlush && this.suppressor.isSuppressing()) {
        this.deps.logger.info("Unban suprimido (flush de apagado).", {
          jail: entry.jail,
          ip: entry.ip,
        });
        return;
      }
      if (this.isIgnored(entry.jail, entry.ip)) {
        this.deps.logger.info("Unban ignorado por filtro.", {
          jail: entry.jail,
          ip: entry.ip,
        });
        return;
      }
      if (this.mode === "batch") {
        this.enqueueUnban(entry.ip, entry.jail);
        return;
      }
      await this.sendUnban(entry.ip, entry.jail);
    }
  }

  private isIgnored(jail: string, ip: string): boolean {
    return this.deps.ignoreJails.has(jail) || this.deps.ignoreIps.has(ip);
  }

  private enqueueBan(ip: string, jail: string): void {
    this.ensureWindow();
    this.buffer.addBan(ip, jail);
    this.deps.logger.info("Ban encolado en el lote.", { ip, jail });
    this.maybeFlushEarly();
  }

  private enqueueUnban(ip: string, jail: string): void {
    if ((this.deps.notifyUnbans ?? "count") === "off") {
      this.deps.logger.info("Unban omitido (NOTIFY_UNBANS=off).", { ip, jail });
      return;
    }
    this.ensureWindow();
    this.buffer.addUnban(ip, jail);
    this.deps.logger.info("Unban encolado en el lote.", { ip, jail });
    this.maybeFlushEarly();
  }

  private ensureWindow(): void {
    if (this.window === undefined) {
      this.window = windowFor(this.deps.now(), this.deps.batchWindowSec ?? 3600);
    }
  }

  private maybeFlushEarly(): void {
    const max = this.deps.batchMaxEvents ?? 0;
    if (max > 0 && this.buffer.size >= max) {
      void this.flush();
    }
  }

  private scheduleLocked(): void {
    if (this.window === undefined) return;
    const ms = Math.max(this.window.end.getTime() - this.deps.now().getTime(), 0);
    const set =
      this.deps.setTimer ?? ((cb: () => void, delay: number) => setTimeout(cb, delay));
    this.timer = set(() => {
      void this.onWindowTimer();
    }, ms);
    this.timer.unref?.();
  }

  private async enqueueFlush(): Promise<void> {
    const run = this.flushTail.then(() => this.flushLocked());
    this.flushTail = run.catch(() => undefined);
    await run;
  }

  private async onWindowTimer(): Promise<void> {
    this.timer = undefined;
    const snapshot = this.window ?? windowFor(this.deps.now(), this.deps.batchWindowSec ?? 3600);
    await this.enqueueFlush();
    this.window = windowFor(snapshot.end, this.deps.batchWindowSec ?? 3600);
    this.scheduleLocked();
  }

  private async flushLocked(): Promise<void> {
    if (this.buffer.isEmpty) return;
    const { bans, unbans } = this.buffer.snapshot();
    const unbanMode = this.deps.notifyUnbans ?? "count";
    const texts = formatBatchSummary(
      {
        bans,
        unbans: unbanMode === "off" ? [] : unbans,
        showIps: this.deps.batchShowIps ?? false,
        unbanMode,
      },
      this.deps.messages,
    );
    if (texts.length === 0) {
      this.buffer.drain(bans.length, unbans.length);
      return;
    }
    if (this.buffer.droppedCount > 0) {
      this.deps.logger.warn("Buffer del lote lleno: se descartaron eventos antiguos.", {
        dropped: this.buffer.droppedCount,
      });
    }
    try {
      for (const text of texts) {
        await this.deps.notifier.sendMessage(this.deps.chatId, text, this.sendOptions());
      }
    } catch (error) {
      this.deps.logger.error("Error enviando el resumen del lote; se reintentará.", {
        error: errText(error),
      });
      return;
    }
    try {
      const state = await this.deps.counterStore.load();
      const at = formatLocalTime(this.deps.now());
      let next = state;
      for (const ban of bans) {
        next = applyBan(next, ban.jail, this.deps.repeatOffenderJails, at);
      }
      if (bans.length > 0) await this.deps.counterStore.save(next);
      this.buffer.drain(bans.length, unbans.length);
      this.deps.logger.info("Resumen del lote enviado.", {
        bans: bans.length,
        unbans: unbanMode === "off" ? 0 : unbans.length,
        messages: texts.length,
      });
    } catch (error) {
      this.buffer.drain(bans.length, unbans.length);
      this.deps.logger.error("Resumen enviado pero falló la actualización del contador.", {
        error: errText(error),
      });
    }
  }

  private async sendBan(ip: string, jail: string): Promise<void> {
    try {
      const state = await this.deps.counterStore.load();
      const at = formatLocalTime(this.deps.now());
      const repeatOffender = this.deps.repeatOffenderJails.has(jail);
      const text = repeatOffender
        ? this.deps.messages.repeatOffenderBan(ip, jail)
        : this.deps.messages.ban(ip, jail);

      await this.deps.notifier.sendMessage(this.deps.chatId, text, this.sendOptions());

      const next = applyBan(state, jail, this.deps.repeatOffenderJails, at);
      await this.deps.counterStore.save(next);

      this.deps.logger.info(
        repeatOffender ? "Bloqueo de reincidente notificado." : "Bloqueo notificado.",
        { ip, jail, repeatOffender },
      );
    } catch (error) {
      this.deps.logger.error("Error enviando mensaje de ban.", {
        ip,
        jail,
        error: errText(error),
      });
    }
  }

  private async sendUnban(ip: string, jail: string): Promise<void> {
    try {
      const text = this.deps.messages.unban(ip, jail);
      await this.deps.notifier.sendMessage(this.deps.chatId, text, this.sendOptions());
      this.deps.logger.info("IP desbloqueada.", { ip, jail });
    } catch (error) {
      this.deps.logger.error("Error enviando mensaje de unban.", {
        ip,
        jail,
        error: errText(error),
      });
    }
  }

  private async sendRotation(reason: "size" | "inode"): Promise<void> {
    try {
      const text =
        reason === "size"
          ? this.deps.messages.logRotationSize()
          : this.deps.messages.logRotationInode();
      await this.deps.notifier.sendMessage(this.deps.chatId, text, this.sendOptions());
      this.deps.logger.info("Aviso de rotación de log enviado.", { reason });
    } catch (error) {
      this.deps.logger.error("Error enviando aviso de rotación.", {
        reason,
        error: errText(error),
      });
    }
  }

  private sendOptions(): { threadId?: number } {
    return this.deps.threadId !== undefined ? { threadId: this.deps.threadId } : {};
  }
}
