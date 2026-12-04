import type { CounterState } from "../entities/counter-state.ts";
import type { MessageKeyboard } from "../entities/message.ts";

export type MessageLang = "es" | "en";

export interface ChatIdInput {
  userId?: string;
  chatId: string;
  threadId?: string;
}

export interface ResetKeyboardValues {
  daily: number;
  repeatOffenders: number;
  total: number;
}

export interface MessageTemplates {
  maxMessageLength: number;
  ban(ip: string, jail: string): string;
  repeatOffenderBan(ip: string, jail: string): string;
  unban(ip: string, jail: string): string;
  logRotationSize(): string;
  logRotationInode(): string;
  configTitle(): string;
  configKeyboard(): MessageKeyboard;
  counterTitle(): string;
  counterKeyboard(state: CounterState): MessageKeyboard;
  resetTitle(): string;
  resetKeyboard(values: ResetKeyboardValues): MessageKeyboard;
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
