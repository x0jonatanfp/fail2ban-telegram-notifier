import { afterEach, describe, expect, it } from "vitest";
import type { IncomingUpdate } from "../../src/domain/entities/incoming-update.ts";
import {
  DISCORD_WEBHOOK_PATH,
  DiscordWebhookUpdateSource,
} from "../../src/infrastructure/discord/webhook-update-source.ts";
import { createTestLogger } from "../test/helpers.ts";

const sources: DiscordWebhookUpdateSource[] = [];
afterEach(async () => {
  await Promise.all(sources.splice(0).map((source) => source.stop()));
});

async function start(): Promise<{
  source: DiscordWebhookUpdateSource;
  updates: IncomingUpdate[];
  post: (body: unknown) => Promise<Response>;
}> {
  const source = new DiscordWebhookUpdateSource({
    host: "127.0.0.1",
    port: 0,
    receive: true,
    logger: createTestLogger(),
  });
  sources.push(source);
  const updates: IncomingUpdate[] = [];
  await source.start(async (update) => {
    updates.push(update);
  });
  const post = (body: unknown) =>
    fetch(`${source.webhookUrl}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  return { source, updates, post };
}

const messageBody = (content: string) => ({
  type: "message",
  channel: "general",
  channelId: "123456789012345678",
  messageId: "987654321098765432",
  author: { id: "424242424242424242", username: "someuser" },
  content,
  attachments: [],
  createdAt: "2026-12-04T10:00:00.000Z",
});

const buttonBody = (customId: string) => ({
  type: "button",
  customId,
  channel: "general",
  channelId: "123456789012345678",
  messageId: "987654321098765432",
  user: { id: "424242424242424242", username: "someuser" },
  interactionToken: "token-1",
});

describe("DiscordWebhookUpdateSource", () => {
  it("escucha en la ruta del webhook y normaliza /f2b y /chat_id", async () => {
    const { source, updates, post } = await start();
    expect(source.webhookUrl).toContain(DISCORD_WEBHOOK_PATH);

    expect((await post(messageBody("/f2b"))).status).toBe(200);
    expect((await post(messageBody("/chat_id"))).status).toBe(200);

    expect(updates).toEqual([
      {
        kind: "message",
        chatId: "123456789012345678",
        messageId: "987654321098765432",
        userId: "424242424242424242",
        text: "/f2b",
      },
      {
        kind: "message",
        chatId: "123456789012345678",
        messageId: "987654321098765432",
        userId: "424242424242424242",
        text: "/chat_id",
      },
    ]);
  });

  it("quita el prefijo f2b: de los botones y normaliza los noop", async () => {
    const { updates, post } = await start();

    await post(buttonBody("f2b:show_counter"));
    await post(buttonBody("f2b:not_touch"));
    await post(buttonBody("f2b:noop:1"));

    expect(updates.map((update) => (update.kind === "callback" ? update.callbackData : ""))).toEqual([
      "show_counter",
      "not_touch",
      "noop",
    ]);
    expect(updates[0]).toEqual({
      kind: "callback",
      chatId: "123456789012345678",
      messageId: "987654321098765432",
      userId: "424242424242424242",
      callbackId: "token-1",
      callbackData: "show_counter",
    });
  });

  it("responde 400 a un cuerpo inválido y no llama al handler", async () => {
    const { updates, post } = await start();
    expect((await post({})).status).toBe(400);
    expect((await post({ type: "message" })).status).toBe(400);
    expect((await post(buttonBody("ajeno:boton"))).status).toBe(400);
    expect(updates).toHaveLength(0);
  });

  it("responde 400 a un JSON roto", async () => {
    const { source, updates } = await start();
    const response = await fetch(source.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{no es json",
    });
    expect(response.status).toBe(400);
    expect(updates).toHaveLength(0);
  });

  it("responde 404 en otra ruta o método", async () => {
    const { source } = await start();
    expect((await fetch(source.webhookUrl.replace(DISCORD_WEBHOOK_PATH, "/otra"))).status).toBe(
      404,
    );
    expect((await fetch(source.webhookUrl)).status).toBe(404);
  });

  it("con receive=false no abre el puerto", async () => {
    const source = new DiscordWebhookUpdateSource({
      host: "127.0.0.1",
      port: 0,
      receive: false,
      logger: createTestLogger(),
    });
    sources.push(source);
    await source.start(async () => undefined);
    expect(source.port).toBe(0);
    await expect(fetch(source.webhookUrl)).rejects.toThrowError();
  });
});
