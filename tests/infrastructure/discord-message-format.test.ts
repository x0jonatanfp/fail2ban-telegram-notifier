import { describe, expect, it } from "vitest";
import {
  BUTTON_PREFIX,
  DISCORD_MAX_MESSAGE_LEN,
  getDiscordMessages,
} from "../../src/infrastructure/discord/message-format.ts";

const es = getDiscordMessages("es");
const en = getDiscordMessages("en");

describe("plantillas de Discord (es)", () => {
  it("ban, reincidente y desbloqueo usan Markdown con spoiler", () => {
    expect(es.ban("203.0.113.7", "sshd")).toBe(
      "🔒 IP ||203.0.113.7|| ha sido **bloqueada** por ***sshd***.",
    );
    expect(es.repeatOffenderBan("203.0.113.7", "recidive")).toBe(
      "🚫 IP ||203.0.113.7|| **reincidente**: bloqueada por *recidive*.",
    );
    expect(es.unban("203.0.113.7", "sshd")).toBe(
      "🌐 IP ||203.0.113.7|| ha sido **desbloqueada** por *sshd*.",
    );
  });

  it("avisos de rotación", () => {
    expect(es.logRotationSize()).toBe("**🔄 Rotación de log detectada, reabriendo...**");
    expect(es.logRotationInode()).toBe("**📂 Reemplazo de log detectado, reabriendo...**");
  });

  it("/f2b y sus botones con prefijo f2b:", () => {
    expect(es.configTitle()).toBe("🛠️ **Configuración F2B**");
    expect(es.configKeyboard()).toEqual({
      rows: [
        [
          { label: "📊 ¡Mostrar valores!", id: "f2b:show_counter" },
          { label: "⚠️ ¡No tocar!", id: "f2b:not_touch" },
        ],
      ],
    });
  });

  it("contador y reinicio usan ids noop numerados", () => {
    expect(es.counterTitle()).toBe("**📊 CONTADOR DE BLOQUEOS**");
    expect(
      es.counterKeyboard({ daily: 3, repeatOffenders: 1, total: 10, last: "12:34:56" }),
    ).toEqual({
      rows: [
        [{ label: "📈 Diarios: 3", id: "f2b:noop:1" }],
        [{ label: "🚫 Reincidentes: 1", id: "f2b:noop:2" }],
        [{ label: "🔒 Totales: 10", id: "f2b:noop:3" }],
        [{ label: "⏲️ Última acción: 12:34:56", id: "f2b:noop:4" }],
      ],
    });
    expect(
      es.counterKeyboard({ daily: 0, repeatOffenders: 0, total: 0, last: null }).rows[3]?.[0]
        ?.label,
    ).toBe("⏲️ Última acción: -");
    expect(es.resetTitle()).toBe("**🔄 ¡CONTADOR REINICIADO!**");
    expect(es.resetKeyboard({ daily: 3, repeatOffenders: 1, total: 10 })).toEqual({
      rows: [
        [{ label: "📊 Diarios: 3", id: "f2b:noop:1" }],
        [{ label: "🚫 Reincidentes: 1", id: "f2b:noop:2" }],
        [{ label: "🔒 Totales: 10", id: "f2b:noop:3" }],
      ],
    });
  });

  it("/chat_id enseña canal y usuario; sin usuario usa '-'", () => {
    expect(es.chatIds({ userId: "42", chatId: "123456789012345678" })).toBe(
      "👤 **Tu User ID:** ||42||\n" +
        "💬 **ID del canal:** ||123456789012345678||\n" +
        "🔍 **¡Guárdalo de forma segura!** 🔒",
    );
    expect(es.chatIds({ chatId: "123" })).toContain("||-||");
  });

  it("/start y /help", () => {
    expect(es.start()).toBe("Hola. Usa /chat_id o /f2b.");
    expect(es.help()).toBe(
      "🛠️ **Comandos:**\n/chat_id - IDs de chat\n/f2b - Estadísticas\n/help - Ayuda",
    );
  });

  it("resumen por lotes", () => {
    expect(es.batchTitle()).toBe("📊 Última hora");
    expect(es.batchBans(2, "sshd 2")).toBe("🔒 2 bloqueos (sshd 2)");
    expect(es.batchBans(1, "")).toBe("🔒 1 bloqueo");
    expect(es.batchUnbans(3)).toBe("🌐 3 desbloqueos");
    expect(es.batchOther(4)).toBe("otras 4");
    expect(es.batchJailCount("sshd", 2)).toBe("sshd 2");
    expect(es.batchJailIps("sshd", 2, "||1.2.3.4|| ||1.2.3.5||")).toBe(
      "sshd (2): ||1.2.3.4|| ||1.2.3.5||",
    );
    expect(es.batchSpoilerIp("1.2.3.4")).toBe("||1.2.3.4||");
  });

  it("declara el límite de 2000 caracteres de Discord", () => {
    expect(es.maxMessageLength).toBe(DISCORD_MAX_MESSAGE_LEN);
    expect(es.maxMessageLength).toBe(2000);
    expect(BUTTON_PREFIX).toBe("f2b:");
  });
});

describe("plantillas de Discord (en)", () => {
  it("traduce los mensajes", () => {
    expect(en.ban("1.2.3.4", "sshd")).toBe(
      "🔒 IP ||1.2.3.4|| has been **banned** by ***sshd***.",
    );
    expect(en.repeatOffenderBan("1.2.3.4", "recidive")).toBe(
      "🚫 IP ||1.2.3.4|| **repeat offender**: banned by *recidive*.",
    );
    expect(en.unban("1.2.3.4", "sshd")).toBe(
      "🌐 IP ||1.2.3.4|| has been **unbanned** by *sshd*.",
    );
    expect(en.logRotationSize()).toBe("**🔄 Log rotation detected, reopening...**");
    expect(en.logRotationInode()).toBe("**📂 Log file replaced, reopening...**");
    expect(en.configTitle()).toBe("🛠️ **F2B settings**");
    expect(en.configKeyboard()).toEqual({
      rows: [
        [
          { label: "📊 Show values!", id: "f2b:show_counter" },
          { label: "⚠️ Don't touch!", id: "f2b:not_touch" },
        ],
      ],
    });
    expect(en.counterTitle()).toBe("**📊 BAN COUNTER**");
    expect(
      en.counterKeyboard({ daily: 3, repeatOffenders: 1, total: 10, last: "12:34:56" }),
    ).toEqual({
      rows: [
        [{ label: "📈 Daily: 3", id: "f2b:noop:1" }],
        [{ label: "🚫 Reoffenders: 1", id: "f2b:noop:2" }],
        [{ label: "🔒 Total: 10", id: "f2b:noop:3" }],
        [{ label: "⏲️ Last action: 12:34:56", id: "f2b:noop:4" }],
      ],
    });
    expect(en.resetTitle()).toBe("**🔄 COUNTER RESET!**");
    expect(en.resetKeyboard({ daily: 3, repeatOffenders: 1, total: 10 })).toEqual({
      rows: [
        [{ label: "📈 Daily: 3", id: "f2b:noop:1" }],
        [{ label: "🚫 Reoffenders: 1", id: "f2b:noop:2" }],
        [{ label: "🔒 Total: 10", id: "f2b:noop:3" }],
      ],
    });
    expect(en.chatIds({ userId: "42", chatId: "123" })).toBe(
      "👤 **Your user ID:** ||42||\n" +
        "💬 **Channel ID:** ||123||\n" +
        "🔍 **Keep it somewhere safe!** 🔒",
    );
    expect(en.start()).toBe("Hi. Use /chat_id or /f2b.");
    expect(en.help()).toBe(
      "🛠️ **Commands:**\n/chat_id - Chat IDs\n/f2b - Statistics\n/help - Help",
    );
    expect(en.batchTitle()).toBe("📊 Last hour");
    expect(en.batchBans(1, "")).toBe("🔒 1 ban");
    expect(en.batchUnbans(2)).toBe("🌐 2 unbans");
    expect(en.batchOther(3)).toBe("other 3");
    expect(en.maxMessageLength).toBe(2000);
  });
});
