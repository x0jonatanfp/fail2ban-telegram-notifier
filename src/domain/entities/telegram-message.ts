export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface SendMessageOptions {
  parseMode?: string;
  replyMarkup?: InlineKeyboardMarkup;
  threadId?: number;
}

export interface SendMessageResult {
  messageId?: number;
}
