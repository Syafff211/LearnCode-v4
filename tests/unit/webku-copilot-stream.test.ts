import { describe, expect, it } from "vitest";

import { consumeWebkuAiStream } from "@/lib/webku-copilot-stream";

const encoder = new TextEncoder();
function responseStream(chunks: string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe("WebKu Copilot SSE stream", () => {
  it("delivers successful answer deltas before the done event", async () => {
    const deltas: string[] = [];
    const started: string[] = [];
    const answer = await consumeWebkuAiStream(responseStream([
      'data: {"type":"start","conversationId":"chat-1","remaining":4}\n\n',
      'data: {"type":"delta","text":"Halo"}\n\n',
      'data: {"type":"delta","text":" WebKu"}\n\n',
      'data: {"type":"done"}\n\n',
    ]), {
      onStart: (event) => started.push(event.conversationId ?? ""),
      onDelta: (text) => deltas.push(text),
    });

    expect(answer).toBe("Halo WebKu");
    expect(deltas).toEqual(["Halo", " WebKu"]);
    expect(started).toEqual(["chat-1"]);
  });

  it("surfaces an AI failure event rather than treating it as a successful answer", async () => {
    await expect(consumeWebkuAiStream(responseStream([
      'data: {"type":"error","message":"Provider sedang gagal."}\n\n',
    ]))).rejects.toThrow("Provider sedang gagal.");
  });

  it("aborts a pending stream read when the user stops the request", async () => {
    let canceled = false;
    const stream = new ReadableStream<Uint8Array>({ cancel() { canceled = true; } });
    const controller = new AbortController();
    const pending = consumeWebkuAiStream(stream, {}, controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(canceled).toBe(true);
  });

  it("forwards chunks as they arrive over a slow connection", async () => {
    const deltas: string[] = [];
    const firstDelta = new Promise<string>((resolve) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('data: {"type":"delta","text":"bagian satu"}\n\n'));
          setTimeout(() => {
            controller.enqueue(encoder.encode('data: {"type":"delta","text":" bagian dua"}\n\n'));
            controller.enqueue(encoder.encode('data: {"type":"done"}\n\n'));
            controller.close();
          }, 30);
        },
      });
      void consumeWebkuAiStream(stream, { onDelta: (text) => {
        deltas.push(text);
        if (deltas.length === 1) resolve(text);
      } });
    });

    await expect(firstDelta).resolves.toBe("bagian satu");
    expect(deltas).toEqual(["bagian satu"]);
    await new Promise((resolve) => setTimeout(resolve, 45));
    expect(deltas).toEqual(["bagian satu", " bagian dua"]);
  });

  it("rejects an abruptly closed connection without a done event", async () => {
    await expect(consumeWebkuAiStream(responseStream([
      'data: {"type":"delta","text":"belum lengkap"}\n\n',
    ]))).rejects.toThrow("Koneksi terputus");
  });
});
