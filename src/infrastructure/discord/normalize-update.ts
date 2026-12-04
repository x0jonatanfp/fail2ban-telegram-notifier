import type { IncomingUpdate } from "../../domain/entities/incoming-update.ts";
import { BUTTON_PREFIX } from "./message-format.ts";

interface RawAuthor {
  id?: unknown;
}

interface RawBody {
  type?: unknown;
  channel?: unknown;
  channelId?: unknown;
  messageId?: unknown;
  content?: unknown;
  author?: RawAuthor;
  user?: RawAuthor;
  customId?: unknown;
  interactionToken?: unknown;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function buttonAction(customId: string): string | null {
  if (!customId.startsWith(BUTTON_PREFIX)) return null;
  const action = customId.slice(BUTTON_PREFIX.length);
  return action.startsWith("noop") ? "noop" : action;
}

export function normalizeDiscordUpdate(raw: unknown): IncomingUpdate | null {
  if (raw === null || typeof raw !== "object") return null;
  const body = raw as RawBody;
  const chatId = asString(body.channelId);
  const messageId = asString(body.messageId);

  if (body.type === "message") {
    if (chatId === undefined || messageId === undefined) return null;
    const userId = asString(body.author?.id);
    const text = asString(body.content);
    return {
      kind: "message",
      chatId,
      messageId,
      ...(userId !== undefined ? { userId } : {}),
      ...(text !== undefined ? { text } : {}),
    };
  }

  if (body.type === "button") {
    const customId = asString(body.customId);
    if (chatId === undefined || customId === undefined) return null;
    const action = buttonAction(customId);
    if (action === null) return null;
    const userId = asString(body.user?.id);
    const interactionToken = asString(body.interactionToken);
    return {
      kind: "callback",
      chatId,
      callbackData: action,
      ...(messageId !== undefined ? { messageId } : {}),
      ...(userId !== undefined ? { userId } : {}),
      ...(interactionToken !== undefined ? { callbackId: interactionToken } : {}),
    };
  }

  return null;
}
