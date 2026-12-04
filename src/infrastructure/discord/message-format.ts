import type { MessageKeyboard } from "../../domain/entities/message.ts";
import type {
  MessageLang,
  MessageTemplates,
} from "../../domain/services/message-templates.ts";

export const DISCORD_MAX_MESSAGE_LEN = 2000;

export const BUTTON_PREFIX = "f2b:";

function displayLast(last: string | null): string {
  return last ?? "-";
}

function noopId(index: number): string {
  return `${BUTTON_PREFIX}noop:${index}`;
}

function counterRows(
  daily: number,
  repeatOffenders: number,
  total: number,
  last: string | null,
  labels: { daily: string; repeatOffenders: string; total: string; last: string },
): MessageKeyboard {
  const buttons = [
    `${labels.daily}: ${daily}`,
    `${labels.repeatOffenders}: ${repeatOffenders}`,
    `${labels.total}: ${total}`,
    `${labels.last}: ${displayLast(last)}`,
  ];
  return {
    rows: buttons.map((label, index) => [{ label, id: noopId(index + 1) }]),
  };
}

const es: MessageTemplates = {
  maxMessageLength: DISCORD_MAX_MESSAGE_LEN,
  ban: (ip, jail) =>
    `🔒 IP ||${ip}|| ha sido **bloqueada** por ***${jail}***.`,
  repeatOffenderBan: (ip, jail) =>
    `🚫 IP ||${ip}|| **reincidente**: bloqueada por *${jail}*.`,
  unban: (ip, jail) =>
    `🌐 IP ||${ip}|| ha sido **desbloqueada** por *${jail}*.`,
  logRotationSize: () => "**🔄 Rotación de log detectada, reabriendo...**",
  logRotationInode: () => "**📂 Reemplazo de log detectado, reabriendo...**",
  configTitle: () => "🛠️ **Configuración F2B**",
  configKeyboard: () => ({
    rows: [
      [
        { label: "📊 ¡Mostrar valores!", id: `${BUTTON_PREFIX}show_counter` },
        { label: "⚠️ ¡No tocar!", id: `${BUTTON_PREFIX}not_touch` },
      ],
    ],
  }),
  counterTitle: () => "**📊 CONTADOR DE BLOQUEOS**",
  counterKeyboard: (state) =>
    counterRows(state.daily, state.repeatOffenders, state.total, state.last, {
      daily: "📈 Diarios",
      repeatOffenders: "🚫 Reincidentes",
      total: "🔒 Totales",
      last: "⏲️ Última acción",
    }),
  resetTitle: () => "**🔄 ¡CONTADOR REINICIADO!**",
  resetKeyboard: (values) => ({
    rows: [
      [{ label: `📊 Diarios: ${values.daily}`, id: noopId(1) }],
      [{ label: `🚫 Reincidentes: ${values.repeatOffenders}`, id: noopId(2) }],
      [{ label: `🔒 Totales: ${values.total}`, id: noopId(3) }],
    ],
  }),
  chatIds: (input) =>
    `👤 **Tu User ID:** ||${input.userId ?? "-"}||\n` +
    `💬 **ID del canal:** ||${input.chatId}||\n` +
    "🔍 **¡Guárdalo de forma segura!** 🔒",
  batchTitle: () => "📊 Última hora",
  batchBans: (count, breakdown) =>
    breakdown === ""
      ? `🔒 ${count} ${count === 1 ? "bloqueo" : "bloqueos"}`
      : `🔒 ${count} ${count === 1 ? "bloqueo" : "bloqueos"} (${breakdown})`,
  batchUnbans: (count) => `🌐 ${count} ${count === 1 ? "desbloqueo" : "desbloqueos"}`,
  batchOther: (total) => `otras ${total}`,
  batchJailCount: (jail, count) => `${jail} ${count}`,
  batchJailIps: (jail, count, ips) => `${jail} (${count}): ${ips}`,
  batchSpoilerIp: (ip) => `||${ip}||`,
  start: () => "Hola. Usa /chat_id o /f2b.",
  help: () =>
    "🛠️ **Comandos:**\n" +
    "/chat_id - IDs de chat\n" +
    "/f2b - Estadísticas\n" +
    "/help - Ayuda",
};

const en: MessageTemplates = {
  maxMessageLength: DISCORD_MAX_MESSAGE_LEN,
  ban: (ip, jail) => `🔒 IP ||${ip}|| has been **banned** by ***${jail}***.`,
  repeatOffenderBan: (ip, jail) =>
    `🚫 IP ||${ip}|| **repeat offender**: banned by *${jail}*.`,
  unban: (ip, jail) => `🌐 IP ||${ip}|| has been **unbanned** by *${jail}*.`,
  logRotationSize: () => "**🔄 Log rotation detected, reopening...**",
  logRotationInode: () => "**📂 Log file replaced, reopening...**",
  configTitle: () => "🛠️ **F2B settings**",
  configKeyboard: () => ({
    rows: [
      [
        { label: "📊 Show values!", id: `${BUTTON_PREFIX}show_counter` },
        { label: "⚠️ Don't touch!", id: `${BUTTON_PREFIX}not_touch` },
      ],
    ],
  }),
  counterTitle: () => "**📊 BAN COUNTER**",
  counterKeyboard: (state) =>
    counterRows(state.daily, state.repeatOffenders, state.total, state.last, {
      daily: "📈 Daily",
      repeatOffenders: "🚫 Reoffenders",
      total: "🔒 Total",
      last: "⏲️ Last action",
    }),
  resetTitle: () => "**🔄 COUNTER RESET!**",
  resetKeyboard: (values) => ({
    rows: [
      [{ label: `📈 Daily: ${values.daily}`, id: noopId(1) }],
      [{ label: `🚫 Reoffenders: ${values.repeatOffenders}`, id: noopId(2) }],
      [{ label: `🔒 Total: ${values.total}`, id: noopId(3) }],
    ],
  }),
  chatIds: (input) =>
    `👤 **Your user ID:** ||${input.userId ?? "-"}||\n` +
    `💬 **Channel ID:** ||${input.chatId}||\n` +
    "🔍 **Keep it somewhere safe!** 🔒",
  batchTitle: () => "📊 Last hour",
  batchBans: (count, breakdown) =>
    breakdown === ""
      ? `🔒 ${count} ${count === 1 ? "ban" : "bans"}`
      : `🔒 ${count} ${count === 1 ? "ban" : "bans"} (${breakdown})`,
  batchUnbans: (count) => `🌐 ${count} ${count === 1 ? "unban" : "unbans"}`,
  batchOther: (total) => `other ${total}`,
  batchJailCount: (jail, count) => `${jail} ${count}`,
  batchJailIps: (jail, count, ips) => `${jail} (${count}): ${ips}`,
  batchSpoilerIp: (ip) => `||${ip}||`,
  start: () => "Hi. Use /chat_id or /f2b.",
  help: () =>
    "🛠️ **Commands:**\n" +
    "/chat_id - Chat IDs\n" +
    "/f2b - Statistics\n" +
    "/help - Help",
};

const TEMPLATES: Record<MessageLang, MessageTemplates> = { es, en };

export function getDiscordMessages(lang: MessageLang): MessageTemplates {
  return TEMPLATES[lang];
}
