import type { BatchRecordedEvent } from "./batch-summary.ts";

export const MAX_BATCH_BUFFER_EVENTS = 5000;

export class BatchBuffer {
  private readonly bans: BatchRecordedEvent[] = [];
  private readonly unbans: BatchRecordedEvent[] = [];
  private dropped = 0;

  addBan(ip: string, jail: string): void {
    this.bans.push({ ip, jail });
    this.enforceCap();
  }

  addUnban(ip: string, jail: string): void {
    this.unbans.push({ ip, jail });
    this.enforceCap();
  }

  get banCount(): number {
    return this.bans.length;
  }

  get unbanCount(): number {
    return this.unbans.length;
  }

  get size(): number {
    return this.bans.length + this.unbans.length;
  }

  get isEmpty(): boolean {
    return this.bans.length === 0 && this.unbans.length === 0;
  }

  get droppedCount(): number {
    return this.dropped;
  }

  snapshot(): { bans: BatchRecordedEvent[]; unbans: BatchRecordedEvent[] } {
    return {
      bans: [...this.bans],
      unbans: [...this.unbans],
    };
  }

  clear(): void {
    this.bans.length = 0;
    this.unbans.length = 0;
    this.dropped = 0;
  }

  drain(banCount: number, unbanCount: number): void {
    this.bans.splice(0, banCount);
    this.unbans.splice(0, unbanCount);
    this.dropped = 0;
  }

  private enforceCap(): void {
    while (this.size > MAX_BATCH_BUFFER_EVENTS) {
      if (this.unbans.length > 0) this.unbans.shift();
      else this.bans.shift();
      this.dropped += 1;
    }
  }
}
