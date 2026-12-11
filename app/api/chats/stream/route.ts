import { jsonError } from "@/lib/api-response";
import { chatViewer } from "@/lib/chat-api";
import { subscribe, touchPresence } from "@/lib/chat-events";

/** Server-sent events: new messages, edits, reads and typing for the member. */
export async function GET(request: Request) {
  const viewer = await chatViewer();
  if (!viewer) return jsonError("You need to sign in first.", 401);

  const encoder = new TextEncoder();
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (chunk: string) => {
        if (abort.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          abort.abort();
        }
      };

      write(`retry: 3000\nevent: ready\ndata: {}\n\n`);
      void touchPresence(viewer.id).catch(() => undefined);

      const heartbeat = setInterval(() => {
        write(`: ping\n\n`);
        void touchPresence(viewer.id).catch(() => undefined);
      }, 25_000);

      abort.signal.addEventListener(
        "abort",
        () => {
          clearInterval(heartbeat);
          try {
            controller.close();
          } catch {
            /* Already closed. */
          }
        },
        { once: true },
      );

      try {
        await subscribe(viewer.id, abort.signal, (event) => {
          write(`event: chat\ndata: ${JSON.stringify(event)}\n\n`);
        });
      } catch {
        write(`event: error\ndata: {}\n\n`);
        abort.abort();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
