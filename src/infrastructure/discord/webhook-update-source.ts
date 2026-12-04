import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { IncomingUpdate } from "../../domain/entities/incoming-update.ts";
import type { LoggerPort } from "../../domain/ports/logger.ts";
import type {
  UpdateHandler,
  UpdateSourcePort,
} from "../../domain/ports/update-source.ts";
import { normalizeDiscordUpdate } from "./normalize-update.ts";

export interface DiscordWebhookUpdateSourceOptions {
  host: string;
  port: number;
  receive: boolean;
  logger: LoggerPort;
}

export const DISCORD_WEBHOOK_PATH = "/discord-update";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export class DiscordWebhookUpdateSource implements UpdateSourcePort {
  private server: Server | undefined;
  private boundPort = 0;
  private handler: UpdateHandler | undefined;

  constructor(private readonly options: DiscordWebhookUpdateSourceOptions) {}

  get port(): number {
    return this.boundPort;
  }

  get webhookUrl(): string {
    return `http://${this.options.host}:${this.boundPort}${DISCORD_WEBHOOK_PATH}`;
  }

  async start(handler: UpdateHandler): Promise<void> {
    this.handler = handler;
    if (!this.options.receive) {
      this.options.logger.info("Recepción de Discord desactivada.");
      return;
    }

    this.server = createServer((request, response) => {
      void this.onRequest(request, response);
    });

    await new Promise<void>((resolve, reject) => {
      this.server?.once("error", reject);
      this.server?.listen(this.options.port, this.options.host, () => {
        const address = this.server?.address();
        this.boundPort =
          address !== null && typeof address === "object" ? address.port : this.options.port;
        resolve();
      });
    });

    this.options.logger.info("Webhook de Discord escuchando.", {
      url: this.webhookUrl,
    });
  }

  async stop(): Promise<void> {
    this.handler = undefined;
    const server = this.server;
    this.server = undefined;
    if (server === undefined) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }

  private async onRequest(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    if (request.method !== "POST" || request.url !== DISCORD_WEBHOOK_PATH) {
      response.writeHead(404, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: false, error: "not found" }));
      return;
    }

    let update: IncomingUpdate | null = null;
    try {
      update = normalizeDiscordUpdate(JSON.parse(await readBody(request)));
    } catch (error) {
      this.options.logger.error("Error procesando update de Discord.", {
        error: errorText(error),
      });
    }

    if (update === null) {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: false, error: "invalid body" }));
      return;
    }

    if (this.handler !== undefined) {
      await this.handler(update);
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ ok: true }));
  }
}
