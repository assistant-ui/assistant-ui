import type { OpencodeClient } from "@opencode-ai/sdk/v2/client";
import type { OpenCodeServerEvent } from "./types";

type Listener = (event: OpenCodeServerEvent) => void;

const asRecord = (value: unknown): Record<string, unknown> | null => {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
};

const extractSessionId = (
  type: string,
  properties: Record<string, unknown>,
): string | undefined => {
  if (typeof properties.sessionID === "string") {
    return properties.sessionID;
  }

  const info = asRecord(properties.info);
  if (info) {
    if (typeof info.sessionID === "string") {
      return info.sessionID;
    }

    if (
      (type === "session.created" ||
        type === "session.updated" ||
        type === "session.deleted") &&
      typeof info.id === "string"
    ) {
      return info.id;
    }
  }

  const part = asRecord(properties.part);
  if (part && typeof part.sessionID === "string") {
    return part.sessionID;
  }

  return undefined;
};

const normalizeEventPayload = (event: unknown): OpenCodeServerEvent | null => {
  const outer = asRecord(event);
  if (!outer) return null;

  const payload = asRecord(outer.payload);
  const candidate = payload ?? outer;

  if (
    typeof candidate.type !== "string" ||
    !("properties" in candidate) ||
    !asRecord(candidate.properties)
  ) {
    return null;
  }

  const normalized = {
    type: candidate.type,
    properties: candidate.properties as Record<string, unknown>,
    sessionId: extractSessionId(
      candidate.type,
      candidate.properties as Record<string, unknown>,
    ),
    raw: event,
  } satisfies OpenCodeServerEvent;

  return normalized;
};

export const STREAM_RECONNECTED_EVENT_TYPE = "stream.reconnected";
export const SERVER_CONNECTED_EVENT_TYPE = "server.connected";

export class OpenCodeEventSource {
  private readonly listeners = new Set<Listener>();
  private readonly reconnectDelayMs = 1_000;
  private readonly maxReconnectDelayMs = 30_000;
  private abortController: AbortController | null = null;
  private connectionPromise: Promise<void> | null = null;
  private disconnectPending = false;
  private interruptReconnectWait: (() => void) | null = null;
  private stopped = false;
  private nextReconnectDelayMs = this.reconnectDelayMs;
  private hasAttemptedConnection = false;
  private greeting: OpenCodeServerEvent | null = null;

  private readonly client: OpencodeClient;

  constructor(client: OpencodeClient) {
    this.client = client;
  }

  public subscribe(listener: Listener) {
    if (this.disconnectPending) {
      this.disconnectPending = false;
      this.interruptReconnectWait?.();
    }
    this.listeners.add(listener);
    this.connect();
    let subscribed = true;
    const greeting = this.greeting;
    if (greeting) {
      // A listener that joins a live stream missed the server's greeting.
      queueMicrotask(() => {
        if (subscribed && this.greeting === greeting) {
          this.emit(greeting, [listener]);
        }
      });
    }

    return () => {
      subscribed = false;
      this.listeners.delete(listener);
      // A replay unsubscribes and resubscribes within one synchronous commit,
      // where no stream event can arrive, so only that keeps the stream open.
      if (this.listeners.size === 0 && !this.disconnectPending) {
        this.disconnectPending = true;
        queueMicrotask(() => {
          if (!this.disconnectPending) return;
          this.disconnectPending = false;
          this.disconnect();
        });
      }
    };
  }

  public dispose() {
    this.stopped = true;
    this.disconnectPending = false;
    this.disconnect();
  }

  private emit(
    event: OpenCodeServerEvent,
    listeners: Iterable<Listener> = this.listeners,
  ) {
    for (const listener of listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("[react-opencode] Listener threw an error", error);
      }
    }
  }

  private connect() {
    if (this.connectionPromise || this.stopped) return;
    const connection = this.run().finally(() => {
      if (this.connectionPromise === connection) {
        this.connectionPromise = null;
        if (!this.stopped && this.listeners.size > 0) {
          this.connect();
        }
      }
    });
    this.connectionPromise = connection;
  }

  private disconnect() {
    this.greeting = null;
    this.abortController?.abort();
    this.abortController = null;
    this.interruptReconnectWait?.();
  }

  private waitForReconnect(delayMs: number) {
    return new Promise<void>((resolve) => {
      let timeout: ReturnType<typeof setTimeout> | null = null;
      const finish = () => {
        if (timeout === null) return;
        clearTimeout(timeout);
        timeout = null;
        if (this.interruptReconnectWait === finish) {
          this.interruptReconnectWait = null;
        }
        resolve();
      };

      timeout = setTimeout(finish, delayMs);
      this.interruptReconnectWait = finish;
    });
  }

  private async run() {
    while (!this.stopped) {
      if (this.listeners.size === 0) return;

      const abortController = new AbortController();
      this.abortController = abortController;
      let failedToConnect = true;
      let reconnectDelayMs = this.reconnectDelayMs;
      const isReconnect = this.hasAttemptedConnection;
      this.hasAttemptedConnection = true;

      try {
        const subscription = await this.client.event.subscribe(undefined, {
          signal: abortController.signal,
          sseMaxRetryAttempts: 1,
          // The SDK otherwise swallows stream failures and ends iteration.
          onSseError: (error) => {
            throw error;
          },
        });

        for await (const event of subscription.stream) {
          if (abortController.signal.aborted || this.stopped) {
            return;
          }

          if (failedToConnect) {
            failedToConnect = false;
            this.nextReconnectDelayMs = this.reconnectDelayMs;
            if (isReconnect) {
              this.emit({
                type: STREAM_RECONNECTED_EVENT_TYPE,
                sessionId: undefined,
                raw: undefined,
                properties: {},
              });
            }
          }

          const normalized = normalizeEventPayload(event);
          if (!normalized) continue;
          this.emit(normalized);
          if (normalized.type === SERVER_CONNECTED_EVENT_TYPE) {
            this.greeting = normalized;
          }
        }
        if (abortController.signal.aborted || this.stopped) {
          return;
        }
      } catch (error) {
        if (abortController.signal.aborted || this.stopped) return;
        console.warn(
          "[react-opencode] OpenCode event stream disconnected",
          error,
        );
        if (failedToConnect) {
          reconnectDelayMs = this.nextReconnectDelayMs;
          this.nextReconnectDelayMs = Math.min(
            this.nextReconnectDelayMs * 2,
            this.maxReconnectDelayMs,
          );
        }
      } finally {
        this.greeting = null;
        if (this.abortController === abortController) {
          this.abortController = null;
        }
      }

      if (this.listeners.size === 0) return;

      await this.waitForReconnect(reconnectDelayMs);
    }
  }
}
