import type {
  InlineKeyboardMarkup,
  SendMessageOptions,
  SendMessageResult,
} from "../entities/telegram-message.ts";

export interface NotifierPort {
  sendMessage(
    chatId: string,
    text: string,
    options?: SendMessageOptions,
  ): Promise<SendMessageResult>;

  deleteMessage(chatId: string, messageId: number): Promise<void>;

  answerCallback(callbackId: string, text?: string): Promise<void>;

  editReplyMarkup(
    chatId: string,
    messageId: number,
    replyMarkup: InlineKeyboardMarkup,
  ): Promise<void>;
}
