import type {
  MessageKeyboard,
  SendMessageOptions,
  SendMessageResult,
} from "../../../domain/entities/message.ts";
import type { NotifierPort } from "../../../domain/ports/notifier.ts";
import { toInlineKeyboard } from "../inline-keyboard.ts";

export interface DirectNotifierOptions {
  token: string;
  apiBaseUrl: string;
  chatId: string;
  parseMode: string;
  threadId?: number;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;

interface TelegramResponse {
  ok?: boolean;
  description?: string;
  result?: { message_id?: number };
}

export class DirectNotifier implements NotifierPort {
  constructor(private readonly options: DirectNotifierOptions) {}

  private url(method: string): string {
    return `${this.options.apiBaseUrl}/bot${this.options.token}/${method}`;
  }

  private async call(method: string, payload: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(this.url(method), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });

    let json: TelegramResponse | undefined;
    try {
      json = (await response.json()) as TelegramResponse;
    } catch {
      json = undefined;
    }

    if (!response.ok || json?.ok === false) {
      const detail = json?.description ?? `HTTP ${response.status}`;
      throw new Error(`Telegram ${method} falló: ${detail}`);
    }
    return json?.result;
  }

  async sendMessage(
    text: string,
    options?: SendMessageOptions,
  ): Promise<SendMessageResult> {
    const payload: Record<string, unknown> = {
      chat_id: this.options.chatId,
      text,
      parse_mode: this.options.parseMode,
    };
    if (options?.keyboard !== undefined) {
      payload.reply_markup = toInlineKeyboard(options.keyboard);
    }
    if (this.options.threadId !== undefined) {
      payload.message_thread_id = this.options.threadId;
    }

    const result = (await this.call("sendMessage", payload)) as
      | { message_id?: number }
      | undefined;
    return result?.message_id !== undefined
      ? { messageId: String(result.message_id) }
      : {};
  }

  async deleteMessage(messageId: string): Promise<void> {
    await this.call("deleteMessage", {
      chat_id: this.options.chatId,
      message_id: Number(messageId),
    });
  }

  async answerCallback(callbackId: string, text = ""): Promise<void> {
    await this.call("answerCallbackQuery", {
      callback_query_id: callbackId,
      text,
    });
  }

  async editKeyboard(messageId: string, keyboard: MessageKeyboard): Promise<void> {
    await this.call("editMessageReplyMarkup", {
      chat_id: this.options.chatId,
      message_id: Number(messageId),
      reply_markup: toInlineKeyboard(keyboard),
    });
  }
}
