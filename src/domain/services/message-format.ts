import type { CounterState } from "../entities/counter-state.ts";
import type { InlineKeyboardMarkup } from "../entities/telegram-message.ts";

export type MessageLang = "es" | "en";

export interface ChatIdInput {
  userId?: number;
  chatId: string;
  threadId?: number;
}

export interface ResetKeyboardValues {
  daily: number;
  repeatOffenders: number;
  total: number;
}

export interface MessageTemplates {
  ban(ip: string, jail: string): string;
  repeatOffenderBan(ip: string, jail: string): string;
  unban(ip: string, jail: string): string;
  logRotationSize(): string;
  logRotationInode(): string;
  configTitle(): string;
  configKeyboard(): InlineKeyboardMarkup;
  counterTitle(): string;
  counterKeyboard(state: CounterState): InlineKeyboardMarkup;
  resetTitle(): string;
  resetKeyboard(values: ResetKeyboardValues): InlineKeyboardMarkup;
  chatIds(input: ChatIdInput): string;
  start(): string;
  help(): string;
  batchTitle(): string;
  batchBans(count: number, breakdown: string): string;
  batchUnbans(count: number): string;
  batchOther(total: number): string;
  batchJailCount(jail: string, count: number): string;
  batchJailIps(jail: string, count: number, ips: string): string;
  batchSpoilerIp(ip: string): string;
}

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
): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: `${labels.daily}: ${daily}`, callback_data: NOOP }],
      [{ text: `${labels.repeatOffenders}: ${repeatOffenders}`, callback_data: NOOP }],
      [{ text: `${labels.total}: ${total}`, callback_data: NOOP }],
      [{ text: `${labels.last}: ${displayLast(last)}`, callback_data: NOOP }],
    ],
  };
}

const es: MessageTemplates = {
  ban: (ip, jail) =>
    `🔒 IP <span class="tg-spoiler">${ip}</span> ha sido <b>bloqueada</b> por <b><i>${jail}</i></b>.`,
  repeatOffenderBan: (ip, jail) =>
    `🚫 IP <span class="tg-spoiler">${ip}</span> <b>reincidente</b>: bloqueada por <i>${jail}</i>.`,
  unban: (ip, jail) =>
    `🌐 IP <span class="tg-spoiler">${ip}</span> ha sido <b>desbloqueada</b> por <i>${jail}</i>.`,
  logRotationSize: () =>
    "<b>🔄 Rotación de log detectada, reabriendo...</b>",
  logRotationInode: () =>
    "<b>📂 Reemplazo de log detectado, reabriendo...</b>",
  configTitle: () => "🛠️ <b>Configuración F2B</b>",
  configKeyboard: () => ({
    inline_keyboard: [
      [
        { text: "📊 ¡Mostrar valores!", callback_data: "show_counter" },
        { text: "⚠️ ¡No tocar!", callback_data: "not_touch" },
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
    inline_keyboard: [
      [{ text: `📊 Diarios: ${values.daily}`, callback_data: NOOP }],
      [{ text: `🚫 Reincidentes: ${values.repeatOffenders}`, callback_data: NOOP }],
      [{ text: `🔒 Totales: ${values.total}`, callback_data: NOOP }],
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
    inline_keyboard: [
      [
        { text: "📊 Show values!", callback_data: "show_counter" },
        { text: "⚠️ Don't touch!", callback_data: "not_touch" },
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
    inline_keyboard: [
      [{ text: `📈 Daily: ${values.daily}`, callback_data: NOOP }],
      [{ text: `🚫 Reoffenders: ${values.repeatOffenders}`, callback_data: NOOP }],
      [{ text: `🔒 Total: ${values.total}`, callback_data: NOOP }],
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

export function getMessages(lang: MessageLang): MessageTemplates {
  return TEMPLATES[lang];
}
