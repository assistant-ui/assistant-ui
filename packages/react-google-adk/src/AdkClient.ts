import { SSEEventDecoder } from "assistant-stream/utils";
import { isRecord, raceWithAbortSignal } from "@assistant-ui/core/internal";
import { getAdkInvocationId, normalizeAdkEvent } from "./AdkEventAccumulator";
import { contentToParts } from "./contentToParts";
import { parseAdkEventValue } from "./parseAdkEvent";
import { toAdkFunctionResponse } from "./toAdkFunctionResponse";
import { adkSessionsUrl, trimTrailingSlashes } from "./adkUrls";
import { ADK_MESSAGE_ID_METADATA_KEY } from "./messageIdMetadataKey";
import type {
  AdkEvent,
  AdkEventPart,
  AdkMessage,
  AdkStreamCallback,
} from "./types";

export type CreateAdkStreamOptions = {
  /**
   * URL to POST to. Either a proxy route (e.g. "/api/adk") or
   * an ADK server base URL (e.g. "http://localhost:8000").
   *
   * When `appName` and `userId` are provided, POSTs to `${api}/run_sse`
   * in ADK-native format. Otherwise POSTs directly to `api` in proxy format
   * (compatible with `parseAdkRequest`).
   */
  api: string;

  /**
   * ADK application name. When provided along with `userId`,
   * enables direct connection to an ADK server.
   */
  appName?: string | undefined;

  /**
   * ADK user ID. Required when `appName` is provided.
   */
  userId?: string | undefined;

  /**
   * Extra headers to send with every request.
   * Can be a static object or an async function for dynamic auth tokens.
   */
  headers?:
    | Record<string, string>
    | (() => Record<string, string> | Promise<Record<string, string>>)
    | undefined;

  /** Maximum UTF-16 code units accepted in one SSE line. Defaults to 16 MiB. */
  maxStreamLineLength?: number | undefined;

  /** Maximum UTF-16 code units retained across one SSE event. Defaults to 16 MiB. */
  maxStreamEventLength?: number | undefined;
};

/**
 * Creates an `AdkStreamCallback` that connects to an ADK endpoint.
 *
 * @example Proxy mode (with a Next.js API route)
 * ```ts
 * const stream = createAdkStream({ api: "/api/adk" });
 * ```
 *
 * @example Direct mode (connecting to ADK server)
 * ```ts
 * const stream = createAdkStream({
 *   api: "http://localhost:8000",
 *   appName: "my-app",
 *   userId: "user-1",
 * });
 * ```
 */
export function createAdkStream(
  options: CreateAdkStreamOptions,
): AdkStreamCallback {
  const { appName, userId } = options;
  let sessionsUrl: string | undefined;
  if (appName != null) {
    if (!appName) {
      throw new Error(
        'createAdkStream direct mode requires a non-empty "appName".',
      );
    }
    if (!userId) {
      throw new Error(
        'createAdkStream direct mode requires "userId" when "appName" is provided.',
      );
    }
    sessionsUrl = adkSessionsUrl(options.api, appName, userId);
  }

  return async function* (messages, config) {
    const request = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await resolveHeaders(options.headers, config.abortSignal)),
      },
      signal: config.abortSignal,
    };

    let messageId = messages.find((message) => message.type === "human")?.id;
    let url: string;
    let body: unknown;

    if (sessionsUrl !== undefined) {
      url = `${trimTrailingSlashes(options.api)}/run_sse`;
      if (config.replacement && !config.checkpointId) {
        throw new Error(
          "A direct ADK edit or regeneration requires an invocation ID.",
        );
      }
      const { externalId } = await config.initialize();
      let newMessage = messagesToContent(messages);
      const checkpointId = config.checkpointId;
      if (checkpointId != null) {
        if (!externalId)
          throw new Error("An ADK session ID is required to rewind.");
        const input = await raceWithAbortSignal(
          config.abortSignal,
          async () => {
            const rewind = await fetch(
              `${sessionsUrl}/${encodeURIComponent(externalId)}/rewind`,
              {
                ...request,
                body: JSON.stringify({
                  rewindBeforeInvocationId: checkpointId,
                }),
              },
            );
            return readRewindResponse(
              rewind,
              config,
              config.replacement || messages.length === 0
                ? checkpointId
                : undefined,
            );
          },
        );
        config.abortSignal.throwIfAborted();
        if (input) {
          if (messages.length === 0) {
            newMessage = { role: "user", parts: input.parts };
            messageId = input.messageId;
          } else {
            newMessage.parts.unshift(
              ...input.parts.filter((part) => part.functionResponse),
            );
          }
        }
      }
      body = {
        appName,
        userId,
        sessionId: externalId,
        newMessage,
        streaming: true,
        ...(config.stateDelta != null && { stateDelta: config.stateDelta }),
        ...(messageId !== undefined && {
          customMetadata: { [ADK_MESSAGE_ID_METADATA_KEY]: messageId },
        }),
      };
    } else {
      url = options.api;
      const { remoteId, externalId } = await config.initialize();
      body = {
        ...messagesToProxyBody(messages, config, externalId ?? remoteId),
        ...(messageId !== undefined && { messageId }),
      };
    }

    const response = await fetch(url, {
      ...request,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(
        `ADK request failed: ${response.status} ${response.statusText}`,
      );
    }

    validateEventStreamContentType(response);
    yield* parseSSEResponse(response, options);
  };
}

// ── Internal helpers ──

async function readRewindResponse(
  response: Response,
  { abortSignal, onRewind }: Parameters<AdkStreamCallback>[1],
  invocationId: string | undefined,
) {
  try {
    if (response.ok) onRewind?.();
    abortSignal.throwIfAborted();
    if (!response.ok)
      throw new Error(
        `ADK session rewind failed: ${response.status} ${response.statusText}`,
      );
    if (invocationId === undefined) return;
    const session: unknown = await raceWithAbortSignal(abortSignal, () =>
      response.json(),
    );
    return readInvocationInput(session, invocationId);
  } finally {
    if (!response.bodyUsed) void response.body?.cancel().catch(() => undefined);
  }
}

function readInvocationInput(session: unknown, invocationId: string) {
  const raw: unknown =
    isRecord(session) && Array.isArray(session.events)
      ? session.events.find(
          (event: unknown) =>
            isRecord(event) &&
            event.author === "user" &&
            getAdkInvocationId(event) === invocationId &&
            event.content,
        )
      : undefined;
  const input =
    raw === undefined
      ? undefined
      : normalizeAdkEvent(
          parseAdkEventValue(raw, "Invalid ADK invocation input"),
        );
  if (!input?.content?.parts?.length) {
    throw new Error(
      "The rewound ADK session is missing the invocation's user input.",
    );
  }
  const storedId = input.customMetadata?.[ADK_MESSAGE_ID_METADATA_KEY];
  const messageId =
    typeof storedId === "string" && storedId ? storedId : input.id;
  return { parts: input.content.parts, messageId };
}

function validateEventStreamContentType(response: Response): void {
  const contentType = response.headers.get("Content-Type");
  const mediaType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "text/event-stream") {
    const received = contentType
      ? `"${contentType}"`
      : "no Content-Type header";
    void response.body?.cancel().catch(() => undefined);
    throw new Error(
      `Expected ADK stream response Content-Type "text/event-stream", received ${received}`,
    );
  }
}

function parseAdkEvent(data: string): AdkEvent {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    throw new Error("Invalid ADK stream event: expected valid JSON.");
  }

  return parseAdkEventValue(value, "Invalid ADK stream event");
}

async function resolveHeaders(
  headers:
    | Record<string, string>
    | (() => Record<string, string> | Promise<Record<string, string>>)
    | undefined,
  signal?: AbortSignal,
): Promise<Record<string, string>> {
  if (!headers) return {};
  if (typeof headers === "function") {
    return await raceWithAbortSignal(signal, headers);
  }
  return headers;
}

/**
 * Converts AdkMessage[] (new messages) into ADK Content format
 * for the direct `/run_sse` endpoint.
 */
function messagesToContent(messages: AdkMessage[]): {
  role: string;
  parts: AdkEventPart[];
} {
  const parts: AdkEventPart[] = [];

  for (const msg of messages) {
    if (msg.type === "human") {
      for (const part of contentToParts(msg.content)) {
        parts.push(part);
      }
    } else if (msg.type === "tool") {
      let response: unknown;
      try {
        response = JSON.parse(msg.content);
      } catch {
        response = msg.content;
      }
      parts.push({
        functionResponse: {
          name: msg.name,
          id: msg.tool_call_id,
          response: toAdkFunctionResponse(response, msg.status === "error"),
        },
      });
    }
  }

  if (parts.length === 0) {
    parts.push({ text: "" });
  }

  return { role: "user", parts };
}

/**
 * Converts AdkMessage[] into the proxy request body format
 * (compatible with `parseAdkRequest`).
 */
function messagesToProxyBody(
  messages: AdkMessage[],
  config: {
    runConfig?: unknown;
    checkpointId?: string | undefined;
    stateDelta?: Record<string, unknown> | undefined;
  },
  sessionId: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = { sessionId };

  if (config.runConfig != null) body.runConfig = config.runConfig;
  if (config.checkpointId != null) body.checkpointId = config.checkpointId;
  if (config.stateDelta != null) body.stateDelta = config.stateDelta;

  // Check if there's a tool result
  const toolMsg = messages.find((m) => m.type === "tool");
  if (toolMsg && toolMsg.type === "tool") {
    // If there are also other messages (e.g. cancellations), send as parts
    if (messages.length > 1) {
      body.parts = messagesToContent(messages).parts;
      return body;
    }

    let result: unknown;
    try {
      result = JSON.parse(toolMsg.content);
    } catch {
      result = toolMsg.content;
    }
    body.type = "tool-result";
    body.toolCallId = toolMsg.tool_call_id;
    body.toolName = toolMsg.name;
    body.result = result;
    body.isError = toolMsg.status === "error";
    return body;
  }

  // Human message(s) - possibly with cancellation tool results prepended
  if (messages.length === 1 && messages[0]!.type === "human") {
    const msg = messages[0]!;
    if (typeof msg.content === "string") {
      body.message = msg.content;
    } else {
      body.parts = contentToParts(msg.content);
    }
    return body;
  }

  // Multiple messages (e.g. cancellations + human): send as parts array
  body.parts = messagesToContent(messages).parts;
  return body;
}

async function* parseSSEResponse(
  response: Response,
  options: Pick<
    CreateAdkStreamOptions,
    "maxStreamLineLength" | "maxStreamEventLength"
  >,
): AsyncGenerator<AdkEvent> {
  if (!response.body) {
    throw new Error("Expected ADK stream response body, received no body");
  }
  const reader = response.body.getReader();
  // Let the SSE parser consume the single permitted leading BOM.
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });

  let shouldCancel = true;
  try {
    const sseDecoder = new SSEEventDecoder({
      trailing: "dispatch",
      maxLineLength: options.maxStreamLineLength,
      maxEventLength: options.maxStreamEventLength,
    });
    while (true) {
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await reader.read();
      } catch (error) {
        shouldCancel = false;
        throw error;
      }

      const { done, value } = result;
      if (done) {
        shouldCancel = false;
        for (const event of sseDecoder.push(decoder.decode())) {
          yield parseAdkEvent(event.data);
        }
        break;
      }

      for (const event of sseDecoder.push(
        decoder.decode(value, { stream: true }),
      )) {
        yield parseAdkEvent(event.data);
      }
    }

    const trailing = sseDecoder.flush();
    if (trailing !== null) yield parseAdkEvent(trailing.data);
  } finally {
    try {
      if (shouldCancel) await reader.cancel().catch(() => undefined);
    } finally {
      reader.releaseLock();
    }
  }
}
