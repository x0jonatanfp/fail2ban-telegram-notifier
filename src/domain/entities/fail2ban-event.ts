export type Fail2banAction = "ban" | "unban";

export interface Fail2banEvent {
  jail: string;
  action: Fail2banAction;
  ip: string;
}

export interface Fail2banLogEntry {
  jail: string;
  action: string;
  ip: string;
}
