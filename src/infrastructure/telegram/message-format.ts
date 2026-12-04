import type { MessageKeyboard } from "../../domain/entities/message.ts";
import type {
  MessageLang,
  MessageTemplates,
} from "../../domain/services/message-templates.ts";

export const TELEGRAM_MAX_MESSAGE_LEN = 4096;

function displayLast(last: string | null): string {
  return last ?? "-";
}

const NOOP = "noop";

function counterRows(
  daily: number,
  repeatOffenders: number,
  total: number,
  last: string | null,
  labels: { daily: string; repeatOffenders: string; total: string; last: string },
): MessageKeyboard {
  return {
    rows: [
      [{ label: `${labels.daily}: ${daily}`, id: NOOP }],
      [{ label: `${labels.repeatOffenders}: ${repeatOffenders}`, id: NOOP }],
      [{ label: `${labels.total}: ${total}`, id: NOOP }],
      [{ label: `${labels.last}: ${displayLast(last)}`, id: NOOP }],
    ],
  };
}

const es: MessageTemplates = {
  maxMessageLength: TELEGRAM_MAX_MESSAGE_LEN,
  ban: (ip, jail) =>
    `🔒 IP <span class="tg-spoiler">${ip}</span> ha sido <b>bloqueada</b> por <b><i>${jail}</i></b>.`,
  repeatOffenderBan: (ip, jail) =>
    `🚫 IP <span class="tg-spoiler">${ip}</span> <b>reincidente</b>: bloqueada por <i>${jail}</i>.`,
  unban: (ip, jail) =>
    `🌐 IP <span class="tg-spoiler">${ip}</span> ha sido <b>desbloqueada</b> por <i>${jail}</i>.`,
  logRotationSize: () => "<b>🔄 Rotación de log detectada, reabriendo...</b>",
  logRotationInode: () => "<b>📂 Reemplazo de log detectado, reabriendo...</b>",
  configTitle: () => "🛠️ <b>Configuración F2B</b>",
  configKeyboard: () => ({
    rows: [
      [
        { label: "📊 ¡Mostrar valores!", id: "show_counter" },
        { label: "⚠️ ¡No tocar!", id: "not_touch" },
      ],
    ],
  }),
  counterTitle: () => "<b>📊 CONTADOR DE BLOQUEOS</b>",
  counterKeyboard: (state) =>
    counterRows(state.daily, state.repeatOffenders, state.total, state.last, {
      daily: "📈 Diarios",
      repeatOffenders: "🚫 Reincidentes",
      total: "🔒 Totales",
      last: "⏲️ Última acción",
    }),
  resetTitle: () => "<b>🔄 ¡CONTADOR REINICIADO!</b>",
  resetKeyboard: (values) => ({
    rows: [
      [{ label: `📊 Diarios: ${values.daily}`, id: NOOP }],
      [{ label: `🚫 Reincidentes: ${values.repeatOffenders}`, id: NOOP }],
      [{ label: `🔒 Totales: ${values.total}`, id: NOOP }],
    ],
  }),
  chatIds: (input) => {
    const threadText =
      input.threadId !== undefined
        ? `\n📂 <b>ID del Tema:</b> <span class='tg-spoiler'>${input.threadId}</span>`
        : "";
    return (
      `👤 <b>Tu User ID:</b> <span class='tg-spoiler'>${input.userId ?? "-"}</span>\n` +
      `💬 <b>Chat/Grupo ID:</b> <span class='tg-spoiler'>${input.chatId}</span>` +
      `${threadText}\n` +
      `🔍 <b>¡Guárdalo de forma segura!</b> 🔒`
    );
  },
  batchTitle: () => "📊 Última hora",
  batchBans: (count, breakdown) =>
    breakdown === ""
      ? `🔒 ${count} ${count === 1 ? "bloqueo" : "bloqueos"}`
      : `🔒 ${count} ${count === 1 ? "bloqueo" : "bloqueos"} (${breakdown})`,
  batchUnbans: (count) => `🌐 ${count} ${count === 1 ? "desbloqueo" : "desbloqueos"}`,
  batchOther: (total) => `otras ${total}`,
  batchJailCount: (jail, count) => `${jail} ${count}`,
  batchJailIps: (jail, count, ips) => `${jail} (${count}): ${ips}`,
  batchSpoilerIp: (ip) => `<span class="tg-spoiler">${ip}</span>`,
  start: () => "Hola. Usa /chat_id o /f2b.",
  help: () =>
    "🛠️ <b>Comandos:</b>\n" +
    "/chat_id - IDs de chat\n" +
    "/f2b - Estadísticas\n" +
    "/help - Ayuda",
};

const en: MessageTemplates = {
  maxMessageLength: TELEGRAM_MAX_MESSAGE_LEN,
  ban: (ip, jail) =>
    `🔒 IP <span class="tg-spoiler">${ip}</span> has been <b>banned</b> by <b><i>${jail}</i></b>.`,
  repeatOffenderBan: (ip, jail) =>
    `🚫 IP <span class="tg-spoiler">${ip}</span> <b>repeat offender</b>: banned by <i>${jail}</i>.`,
  unban: (ip, jail) =>
    `🌐 IP <span class="tg-spoiler">${ip}</span> has been <b>unbanned</b> by <i>${jail}</i>.`,
  logRotationSize: () => "<b>🔄 Log rotation detected, reopening...</b>",
  logRotationInode: () => "<b>📂 Log file replaced, reopening...</b>",
  configTitle: () => "🛠️ <b>F2B settings</b>",
  configKeyboard: () => ({
    rows: [
      [
        { label: "📊 Show values!", id: "show_counter" },
        { label: "⚠️ Don't touch!", id: "not_touch" },
      ],
    ],
  }),
  counterTitle: () => "<b>📊 BAN COUNTER</b>",
  counterKeyboard: (state) =>
    counterRows(state.daily, state.repeatOffenders, state.total, state.last, {
      daily: "📈 Daily",
      repeatOffenders: "🚫 Reoffenders",
      total: "🔒 Total",
      last: "⏲️ Last action",
    }),
  resetTitle: () => "<b>🔄 COUNTER RESET!</b>",
  resetKeyboard: (values) => ({
    rows: [
      [{ label: `📈 Daily: ${values.daily}`, id: NOOP }],
      [{ label: `🚫 Reoffenders: ${values.repeatOffenders}`, id: NOOP }],
      [{ label: `🔒 Total: ${values.total}`, id: NOOP }],
    ],
  }),
  chatIds: (input) => {
    const threadText =
      input.threadId !== undefined
        ? `\n📂 <b>Topic ID:</b> <span class='tg-spoiler'>${input.threadId}</span>`
        : "";
    return (
      `👤 <b>Your User ID:</b> <span class='tg-spoiler'>${input.userId ?? "-"}</span>\n` +
      `💬 <b>Chat/Group ID:</b> <span class='tg-spoiler'>${input.chatId}</span>` +
      `${threadText}\n` +
      `🔍 <b>Keep it somewhere safe!</b> 🔒`
    );
  },
  batchTitle: () => "📊 Last hour",
  batchBans: (count, breakdown) =>
    breakdown === ""
      ? `🔒 ${count} ${count === 1 ? "ban" : "bans"}`
      : `🔒 ${count} ${count === 1 ? "ban" : "bans"} (${breakdown})`,
  batchUnbans: (count) => `🌐 ${count} ${count === 1 ? "unban" : "unbans"}`,
  batchOther: (total) => `other ${total}`,
  batchJailCount: (jail, count) => `${jail} ${count}`,
  batchJailIps: (jail, count, ips) => `${jail} (${count}): ${ips}`,
  batchSpoilerIp: (ip) => `<span class="tg-spoiler">${ip}</span>`,
  start: () => "Hi. Use /chat_id or /f2b.",
  help: () =>
    "🛠️ <b>Commands:</b>\n" +
    "/chat_id - Chat IDs\n" +
    "/f2b - Statistics\n" +
    "/help - Help",
};

const TEMPLATES: Record<MessageLang, MessageTemplates> = { es, en };

export function getTelegramMessages(lang: MessageLang): MessageTemplates {
  return TEMPLATES[lang];
}
