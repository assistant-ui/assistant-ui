import { nullProtoRecord } from "@assistant-ui/core/internal";
import type { OpenCodeServerEvent } from "./types";

type RecoveryEntry = {
  asked?: OpenCodeServerEvent;
  settled?: OpenCodeServerEvent;
};

export class OpenCodeInteractionRecovery {
  private token: number | null = null;
  private readonly fence = new Map<string, keyof RecoveryEntry>();
  private readonly repliesInFlight = new Map<string, number>();
  private ownsEvents = true;
  events = new Map<string, Map<string, RecoveryEntry>>();

  inherit(parent: OpenCodeInteractionRecovery) {
    this.token = parent.token;
    this.events = parent.events;
    this.ownsEvents = false;
  }

  reset(token: number | null) {
    this.token = token;
    this.fence.clear();
    if (this.ownsEvents) this.events.clear();
  }

  finish(token: number) {
    if (this.token === token) this.reset(null);
  }

  async reply(id: string, send: () => Promise<unknown>, settle: () => void) {
    this.repliesInFlight.set(id, (this.repliesInFlight.get(id) ?? 0) + 1);
    try {
      await send();
      this.record(id, "settled");
      settle();
    } finally {
      const remaining = this.repliesInFlight.get(id)! - 1;
      if (remaining > 0) this.repliesInFlight.set(id, remaining);
      else this.repliesInFlight.delete(id);
    }
  }

  record(id: string, state: keyof RecoveryEntry) {
    if (this.token !== null) this.fence.set(id, state);
  }

  retain(
    sessionId: string,
    event: OpenCodeServerEvent,
    extractRequest?: (event: OpenCodeServerEvent) => { id: string } | null,
  ) {
    if (this.token === null) return;
    const requestId = extractRequest
      ? extractRequest(event)?.id
      : event.properties.requestID;
    if (typeof requestId !== "string") return;
    const requests =
      this.events.get(sessionId) ?? new Map<string, RecoveryEntry>();
    requests.set(requestId, {
      ...requests.get(requestId),
      [extractRequest ? "asked" : "settled"]: event,
    });
    this.events.set(sessionId, requests);
  }

  reconcile<T extends { id: string }>(
    requests: readonly T[],
    sessionId: string,
    options: {
      sessionOf: (request: T) => string;
      getPending: () => Readonly<Record<string, T>>;
      isSettled: (id: string) => boolean;
      settle: (request: T, event: OpenCodeServerEvent) => void;
      samePayload: (left: T, right: T) => boolean;
    },
  ) {
    const pending = nullProtoRecord<T>();
    for (const request of requests) {
      const { id } = request;
      if (
        options.sessionOf(request) !== sessionId ||
        this.repliesInFlight.has(id)
      )
        continue;
      if (options.isSettled(id)) continue;
      const state = this.fence.get(id);
      if (state === "settled") {
        const event = this.events.get(sessionId)?.get(id)?.settled;
        if (event) options.settle(request, event);
      } else if (state !== "asked") {
        const existing = options.getPending()[id];
        pending[id] =
          existing && options.samePayload(existing, request)
            ? existing
            : request;
      }
    }
    for (const [id, request] of Object.entries(options.getPending())) {
      if (this.repliesInFlight.has(id) || this.fence.get(id) === "asked") {
        pending[id] = request;
      }
    }
    return pending;
  }
}
