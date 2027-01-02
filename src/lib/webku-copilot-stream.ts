export type WebkuAiStreamEvent = {
  type: "start" | "delta" | "done" | "error" | string;
  text?: string;
  message?: string;
  conversationId?: string;
  remaining?: number;
};

type StreamHandlers = {
  onStart?: (event: WebkuAiStreamEvent) => void;
  onDelta?: (text: string) => void;
};

/** Consume the server-sent event stream without buffering the assistant answer. */
export async function consumeWebkuAiStream(
  body: ReadableStream<Uint8Array>,
  handlers: StreamHandlers = {},
  signal?: AbortSignal,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let output = "";
  let completed = false;
  let streamError = "";
  let onAbort: (() => void) | undefined;

  const abortError = () => new DOMException("Permintaan dihentikan.", "AbortError");
  const readNext = () => {
    if (signal?.aborted) return Promise.reject(abortError());
    if (!signal) return reader.read();
    return new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
      onAbort = () => reject(abortError());
      signal.addEventListener("abort", onAbort, { once: true });
      reader.read().then(resolve, reject).finally(() => {
        if (onAbort) signal.removeEventListener("abort", onAbort);
        onAbort = undefined;
      });
    });
  };

  const dispatch = (frame: string) => {
    const data = frame.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, "")).join("\n");
    if (!data) return;
    let event: WebkuAiStreamEvent;
    try {
      event = JSON.parse(data) as WebkuAiStreamEvent;
    } catch {
      throw new Error("Respons streaming AI tidak valid.");
    }
    if (event.type === "start") handlers.onStart?.(event);
    if (event.type === "delta" && typeof event.text === "string" && event.text.length) {
      output += event.text;
      handlers.onDelta?.(event.text);
    }
    if (event.type === "done") completed = true;
    if (event.type === "error") streamError = event.message ?? "AI Tutor belum dapat menjawab.";
  };

  try {
    while (true) {
      const { value, done } = await readNext();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) dispatch(frame);
    }
    buffer += decoder.decode();
    if (buffer.trim()) dispatch(buffer);
    if (streamError) throw new Error(streamError);
    if (!completed) throw new Error("Koneksi terputus sebelum jawaban selesai. Coba kirim ulang.");
    return output;
  } catch (error) {
    if (signal?.aborted) {
      void reader.cancel().catch(() => undefined);
      throw abortError();
    }
    throw error;
  } finally {
    if (onAbort && signal) signal.removeEventListener("abort", onAbort);
    reader.releaseLock();
  }
}
