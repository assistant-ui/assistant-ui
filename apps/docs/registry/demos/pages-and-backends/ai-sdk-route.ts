import { frontendTools } from "@assistant-ui/ai-sdk";
import {
  convertToModelMessages,
  simulateReadableStream,
  streamText,
  type JSONSchema7,
  type UIMessage,
} from "ai";
import { MockLanguageModelV4 } from "ai/test";

type DoStream = MockLanguageModelV4["doStream"];
type CallOptions = Parameters<DoStream>[0];
type StreamPart =
  Awaited<ReturnType<DoStream>>["stream"] extends ReadableStream<infer P>
    ? P
    : never;

export type ModelCall = {
  modelMessages: number;
  tools: number;
  lastUserText: string;
};

export type ChatRequestBody = {
  messages: UIMessage[];
  system?: string;
  tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
};

const describeCall = (options: CallOptions): ModelCall => {
  const lastUser = options.prompt.findLast((m) => m.role === "user");
  const lastUserText =
    lastUser?.role === "user"
      ? lastUser.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join(" ")
          .trim()
      : "";
  return {
    modelMessages: options.prompt.length,
    tools: options.tools?.length ?? 0,
    lastUserText,
  };
};

/**
 * AI SDK test model that streams a fixed reply word by word. It stands in for
 * the provider model the route names, so the rest of the route runs unchanged.
 */
export function createTestModel(
  write: (call: ModelCall) => string,
  chunkDelayInMs: number,
) {
  return new MockLanguageModelV4({
    provider: "test",
    modelId: "test-model",
    doStream: async (options) => {
      const text = write(describeCall(options));
      const words = text.match(/\S+\s*/g) ?? [];
      const chunks: StreamPart[] = [
        { type: "stream-start", warnings: [] },
        { type: "text-start", id: "text-1" },
        ...words.map((delta): StreamPart => ({
          type: "text-delta",
          id: "text-1",
          delta,
        })),
        { type: "text-end", id: "text-1" },
        {
          type: "finish",
          finishReason: { unified: "stop", raw: "stop" },
          usage: {
            inputTokens: {
              total: 24,
              noCache: 24,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: {
              total: words.length,
              text: words.length,
              reasoning: undefined,
            },
          },
        },
      ];
      return {
        stream: simulateReadableStream({
          chunks,
          initialDelayInMs: chunkDelayInMs * 4,
          chunkDelayInMs,
        }),
      };
    },
  });
}

/** The `ai-sdk-backend` POST handler with the test model in place of `openai(...)`. */
export function createChatRoute(model: MockLanguageModelV4) {
  return async function POST(req: Request) {
    const { messages, system, tools }: ChatRequestBody = await req.json();

    const aiSDKTools = { ...frontendTools(tools ?? {}) };
    const result = streamText({
      abortSignal: req.signal,
      model,
      messages: await convertToModelMessages(messages, { tools: aiSDKTools }),
      tools: aiSDKTools,
      ...(system === undefined ? {} : { system }),
    });

    return result.toUIMessageStreamResponse({
      onError: (error) =>
        error instanceof Error ? error.message : String(error),
    });
  };
}

export type InPageRoute = (req: Request) => Promise<Response> | Response;

/**
 * A `fetch` that hands each request to a handler running in this page instead
 * of the network. An aborted request errors the response body, as a real
 * fetch does.
 */
export function createInPageFetch(route: InPageRoute) {
  return async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const href =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const req = new Request(new URL(href, window.location.origin), init);
    const res = await route(req);
    if (!res.body || !init?.signal) return res;
    return new Response(
      res.body.pipeThrough(new TransformStream(), { signal: init.signal }),
      { status: res.status, statusText: res.statusText, headers: res.headers },
    );
  };
}

export type WireEvent = { index: number; type: string; detail: string };

const detailOf = (event: Record<string, unknown>) => {
  if (typeof event.delta === "string") return JSON.stringify(event.delta);
  if (typeof event.messageId === "string") return event.messageId;
  if (typeof event.finishReason === "string") return event.finishReason;
  if (typeof event.errorText === "string") return event.errorText;
  return "";
};

/**
 * Reads the server-sent events of a UI message stream body and reports each
 * one. Returns a response carrying an untouched copy of the body.
 */
export function tapWireEvents(
  res: Response,
  onEvent: (event: Omit<WireEvent, "index">) => void,
): Response {
  if (!res.body) return res;
  const [forClient, forLog] = res.body.tee();
  void (async () => {
    const reader = forLog.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const data = frame
            .split("\n")
            .filter((line) => line.startsWith("data: "))
            .map((line) => line.slice(6))
            .join("\n");
          if (!data) continue;
          if (data === "[DONE]") {
            onEvent({ type: "[DONE]", detail: "" });
            continue;
          }
          try {
            const event = JSON.parse(data) as Record<string, unknown>;
            onEvent({ type: String(event.type), detail: detailOf(event) });
          } catch {
            onEvent({ type: "data", detail: data });
          }
        }
      }
    } catch {
      onEvent({ type: "aborted", detail: "request cancelled" });
    }
  })();
  return new Response(forClient, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
}
