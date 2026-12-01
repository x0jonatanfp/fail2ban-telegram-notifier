import type { Fail2banLogEntry } from "../entities/fail2ban-event.ts";

const ACTIONS_MARKER = "fail2ban.actions";

const LINE_PATTERN = /\[([^\]]+)\]\s+(\w+)\s+([0-9.]+)/;

export function parseFail2banLine(line: string): Fail2banLogEntry | null {
  if (!line.includes(ACTIONS_MARKER)) return null;

  const match = LINE_PATTERN.exec(line);
  if (match === null) return null;

  const jail = match[1];
  const action = match[2];
  const ip = match[3];
  if (jail === undefined || action === undefined || ip === undefined) return null;

  return { jail, action, ip };
}
