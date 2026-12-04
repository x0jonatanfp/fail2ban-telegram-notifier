import type {
  MessageKeyboard,
  SendMessageOptions,
  SendMessageResult,
} from "../entities/message.ts";

export interface NotifierPort {
  sendMessage(text: string, options?: SendMessageOptions): Promise<SendMessageResult>;

  deleteMessage(messageId: string): Promise<void>;

  answerCallback(callbackId: string, text?: string): Promise<void>;

  editKeyboard(messageId: string, keyboard: MessageKeyboard): Promise<void>;
}
