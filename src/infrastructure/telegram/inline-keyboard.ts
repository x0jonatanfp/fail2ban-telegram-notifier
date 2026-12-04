import type { MessageKeyboard } from "../../domain/entities/message.ts";

export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export function toInlineKeyboard(keyboard: MessageKeyboard): InlineKeyboardMarkup {
  return {
    inline_keyboard: keyboard.rows.map((row) =>
      row.map((button) => ({ text: button.label, callback_data: button.id })),
    ),
  };
}
