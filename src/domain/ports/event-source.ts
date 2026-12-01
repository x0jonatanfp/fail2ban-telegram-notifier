export type LogEventReason = "size" | "inode";

export type LogEvent =
  | { kind: "line"; raw: string }
  | { kind: "rotation"; reason: LogEventReason };

export type LogEventHandler = (event: LogEvent) => Promise<void>;

export interface EventSourcePort {
  start(onEvent: LogEventHandler): Promise<void>;
  stop(): Promise<void>;
}
