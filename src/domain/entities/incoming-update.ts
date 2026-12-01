export type IncomingUpdateKind = "message" | "callback";

export interface IncomingUpdate {
  kind: IncomingUpdateKind;
  chatId: string;
  userId?: number;
  messageId?: number;
  threadId?: number;
  text?: string;
  callbackId?: string;
  callbackData?: string;
}
