export type IncomingUpdateKind = "message" | "callback";

export interface IncomingUpdate {
  kind: IncomingUpdateKind;
  chatId: string;
  userId?: string;
  messageId?: string;
  threadId?: string;
  text?: string;
  callbackId?: string;
  callbackData?: string;
}
