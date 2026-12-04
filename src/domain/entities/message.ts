export interface MessageButton {
  label: string;
  id: string;
}

export interface MessageKeyboard {
  rows: MessageButton[][];
}

export interface SendMessageOptions {
  keyboard?: MessageKeyboard;
}

export interface SendMessageResult {
  messageId?: string;
}
