import type { IncomingUpdate } from "../entities/incoming-update.ts";

export type UpdateHandler = (update: IncomingUpdate) => Promise<void>;

export interface UpdateSourcePort {
  start(handler: UpdateHandler): Promise<void>;
  stop(): Promise<void>;
}
