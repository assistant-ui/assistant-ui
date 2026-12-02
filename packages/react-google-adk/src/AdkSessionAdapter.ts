import type { AssistantStream, AssistantStreamChunk } from "assistant-stream";
import type {
  RemoteThreadInitializeResponse,
  RemoteThreadListAdapter,
  RemoteThreadListResponse,
  RemoteThreadMetadata,
} from "@assistant-ui/core";
import { raceWithAbortSignal } from "@assistant-ui/core/internal";
import { AdkEventAccumulator, normalizeAdkEvent } from "./AdkEventAccumulator";
import { normalizeAdkPart } from "./normalizeAdkPart";
import { parseAdkEventValue } from "./parseAdkEvent";
import type { AdkEvent, AdkMessage, AdkThreadSnapshot } from "./types";
import { adkSessionsUrl } from "./adkUrls";

export type AdkSessionAdapterOptions = {
  /**
   * ADK server base URL (e.g. "http://localhost:8000").
   */
  apiUrl: string;

  /**
   * ADK application name.
   */
  appName: string;

  /**
   * ADK user ID.
   */
  userId: string;

  /**
   * Extra headers for API requests.
   */
  headers?:
    | Record<string, string>
    | (() => Record<string, string> | Promise<Record<string, string>>)
    | undefined;
};

export type AdkArtifactData = {
  inlineData?: { mimeType: string; data: string } | undefined;
  fileData?: { fileUri: string; mimeType?: string | undefined } | undefined;
  text?: string | undefined;
};

type AdkSessionAdapterResult = {
  adapter: RemoteThreadListAdapter &
    Pick<Required<RemoteThreadListAdapter>, "unarchive">;
  load: (
    sessionId: string,
    options?: { signal?: AbortSignal | undefined },
  ) => Promise<AdkThreadSnapshot>;
  artifacts: {
    list: (sessionId: string) => Promise<string[]>;
    load: (
      sessionId: string,
      artifactName: string,
      version?: number,
    ) => Promise<AdkArtifactData>;
    listVersions: (
      sessionId: string,
      artifactName: string,
    ) => Promise<number[]>;
    delete: (sessionId: string, artifactName: string) => Promise<void>;
  };
};

type AdkSessionResponse = {
  id: string;
  events?: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isAdkSessionResponse = (value: unknown): value is AdkSessionResponse => {
  if (!isRecord(value)) return false;

  const id = value.id;
  return typeof id === "string" && id.length > 0;
};

const parseAdkSessionResponse = (
  value: unknown,
  operation: "create" | "fetch" | "load",
): AdkSessionResponse => {
  if (!isAdkSessionResponse(value)) {
    throw new Error(
      `Invalid ADK session ${operation} response: expected an object with a non-empty string "id".`,
    );
  }
  return value;
};

const parseAdkSessionListResponse = (value: unknown): AdkSessionResponse[] => {
  if (!Array.isArray(value)) {
    throw new Error(
      "Invalid ADK session list response: expected an array of sessions.",
    );
  }

  return value.map((session, index) => {
    if (!isAdkSessionResponse(session)) {
      throw new Error(
        `Invalid ADK session list response: session at index ${index} must have a non-empty string "id".`,
      );
    }
    return session;
  });
};

const parseAdkArtifactListResponse = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    throw new Error(
      "Invalid ADK artifact list response: expected an array of artifact names.",
    );
  }

  return value.map((artifact, index) => {
    if (typeof artifact === "string" && artifact.length > 0) {
      return artifact;
    }

    if (isRecord(artifact)) {
      const filename = artifact.filename;
      if (typeof filename === "string" && filename.length > 0) {
        return filename;
      }
    }

    throw new Error(
      `Invalid ADK artifact list response: artifact at index ${index} must be a non-empty string or an object with a non-empty string "filename".`,
    );
  });
};

const parseAdkArtifactResponse = (value: unknown): AdkArtifactData => {
  if (!isRecord(value)) {
    throw new Error(
      'Invalid ADK artifact load response: expected an object containing "text", "inlineData", or "fileData".',
    );
  }

  const normalizedValue = normalizeAdkPart(value);
  const { text, inlineData, fileData } = normalizedValue;
  if (
    text === undefined &&
    inlineData === undefined &&
    fileData === undefined
  ) {
    throw new Error(
      'Invalid ADK artifact load response: expected an object containing "text", "inlineData", or "fileData".',
    );
  }

  if (text !== undefined && typeof text !== "string") {
    throw new Error(
      'Invalid ADK artifact load response: "text" must be a string when present.',
    );
  }

  if (
    inlineData !== undefined &&
    (!isRecord(inlineData) ||
      typeof inlineData.mimeType !== "string" ||
      typeof inlineData.data !== "string")
  ) {
    throw new Error(
      'Invalid ADK artifact load response: "inlineData" must contain string "mimeType" and "data" fields.',
    );
  }

  if (
    fileData !== undefined &&
    (!isRecord(fileData) ||
      typeof fileData.fileUri !== "string" ||
      (fileData.mimeType !== undefined &&
        typeof fileData.mimeType !== "string"))
  ) {
    throw new Error(
      'Invalid ADK artifact load response: "fileData" must contain a string "fileUri" and an optional string "mimeType" field.',
    );
  }

  return normalizedValue as AdkArtifactData;
};

const parseAdkArtifactVersionsResponse = (value: unknown): number[] => {
  if (!Array.isArray(value)) {
    throw new Error(
      "Invalid ADK artifact versions response: expected an array of version numbers.",
    );
  }

  return value.map((version, index) => {
    if (
      typeof version !== "number" ||
      !Number.isInteger(version) ||
      version < 0
    ) {
      throw new Error(
        `Invalid ADK artifact versions response: version at index ${index} must be a non-negative integer.`,
      );
    }
    return version;
  });
};

function replayableSessionEvents(events: AdkEvent[]): AdkEvent[] {
  if (
    !events.some(
      ({ actions }) =>
        isRecord(actions) &&
        (actions.rewindBeforeInvocationId ||
          "rewind_before_invocation_id" in actions),
    )
  )
    return events;

  const normalized = events.map(normalizeAdkEvent);
  const firstEvent = new Map<string, number>();
  for (const [index, { invocationId }] of normalized.entries()) {
    if (invocationId && !firstEvent.has(invocationId))
      firstEvent.set(invocationId, index);
  }

  const replay: AdkEvent[] = [];
  let rewindStart = events.length;
  for (let index = normalized.length - 1; index >= 0; index--) {
    const event = normalized[index]!;
    const target = event.actions?.rewindBeforeInvocationId;
    if (index < rewindStart && target) {
      rewindStart = Math.min(index, firstEvent.get(target) ?? index);
    }
    if (index < rewindStart) {
      replay.push(event);
    } else if (event.actions?.stateDelta || event.actions?.artifactDelta) {
      // ADK compensates state and artifact changes by appending deltas to the log.
      const { stateDelta, artifactDelta } = event.actions;
      replay.push({ id: event.id, actions: { stateDelta, artifactDelta } });
    }
  }
  return replay.reverse();
}

/**
 * Creates a `RemoteThreadListAdapter` backed by ADK's session REST API,
 * plus a `load` function that reconstructs messages from session events.
 *
 * @example
 * ```ts
 * const { adapter, load } = createAdkSessionAdapter({
 *   apiUrl: "http://localhost:8000",
 *   appName: "my-app",
 *   userId: "user-1",
 * });
 *
 * const runtime = useAdkRuntime({
 *   stream: createAdkStream({ ... }),
 *   sessionAdapter: adapter,
 *   load,
 * });
 * ```
 */
export function createAdkSessionAdapter(
  options: AdkSessionAdapterOptions,
): AdkSessionAdapterResult {
  const { apiUrl, appName, userId } = options;
  const baseUrl = adkSessionsUrl(apiUrl, appName, userId);

  const getHeaders = async (
    signal?: AbortSignal,
  ): Promise<Record<string, string>> => {
    if (!options.headers) return {};
    if (typeof options.headers === "function") {
      return await raceWithAbortSignal(signal, options.headers);
    }
    return options.headers;
  };

  const adapter: AdkSessionAdapterResult["adapter"] = {
    async list(): Promise<RemoteThreadListResponse> {
      const headers = await getHeaders();
      const res = await fetch(baseUrl, { headers });
      if (!res.ok) {
        throw new Error(`Failed to list sessions: ${res.status}`);
      }
      const data = parseAdkSessionListResponse(await res.json());

      const threads: RemoteThreadMetadata[] = data.map((session) => ({
        status: "regular" as const,
        remoteId: session.id,
        externalId: session.id,
        title: undefined,
      }));

      return { threads };
    },

    async initialize(
      _threadId: string,
    ): Promise<RemoteThreadInitializeResponse> {
      const headers = await getHeaders();
      const res = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        throw new Error(`Failed to create session: ${res.status}`);
      }
      const session = parseAdkSessionResponse(await res.json(), "create");
      return { remoteId: session.id, externalId: session.id };
    },

    async delete(remoteId: string): Promise<void> {
      const headers = await getHeaders();
      const res = await fetch(`${baseUrl}/${encodeURIComponent(remoteId)}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok && res.status !== 404) {
        throw new Error(`Failed to delete session: ${res.status}`);
      }
    },

    async rename(): Promise<void> {
      // ADK sessions don't support titles
    },

    async archive(): Promise<void> {
      // ADK sessions don't support archiving
    },

    async unarchive(): Promise<void> {
      // ADK sessions don't support archiving
    },

    generateTitle(): Promise<AssistantStream> {
      // Title generation not supported without assistant-cloud
      return Promise.resolve(
        new ReadableStream<AssistantStreamChunk>({
          start(controller) {
            controller.close();
          },
        }),
      );
    },

    async fetch(threadId: string): Promise<RemoteThreadMetadata> {
      const headers = await getHeaders();
      const res = await fetch(`${baseUrl}/${encodeURIComponent(threadId)}`, {
        headers,
      });
      if (!res.ok) {
        throw new Error(`Session not found: ${res.status}`);
      }
      const session = parseAdkSessionResponse(await res.json(), "fetch");
      return {
        status: "regular",
        remoteId: session.id,
        externalId: session.id,
        title: undefined,
      };
    },
  };

  const load = async (
    sessionId: string,
    options?: { signal?: AbortSignal | undefined },
  ): Promise<AdkThreadSnapshot> => {
    const headers = await getHeaders(options?.signal);
    const res = await fetch(`${baseUrl}/${encodeURIComponent(sessionId)}`, {
      headers,
      ...(options?.signal ? { signal: options.signal } : {}),
    });
    if (!res.ok) {
      throw new Error(`Failed to load session: ${res.status}`);
    }
    const session = parseAdkSessionResponse(await res.json(), "load");

    if (session.events !== undefined && !Array.isArray(session.events)) {
      throw new Error(
        'Invalid ADK session load response: expected "events" to be an array when present.',
      );
    }

    // Events carry ordered state and tool transitions, so partial replay can
    // produce a plausible but incorrect thread.
    const events = session.events?.map((event, index) =>
      parseAdkEventValue(event, `Invalid ADK session event at index ${index}`),
    );

    if (!events?.length) {
      return { messages: [] };
    }

    const accumulator = new AdkEventAccumulator();
    let messages: AdkMessage[] = [];
    for (const event of replayableSessionEvents(events)) {
      messages = accumulator.processEvent(event);
    }
    // The per-turn state rides along, so a refetch can swap the thread over in
    // one commit instead of reconstructing it from the messages alone.
    return {
      messages,
      longRunningToolIds: accumulator.getLongRunningToolIds(),
      toolConfirmations: accumulator.getToolConfirmations(),
      authRequests: accumulator.getAuthRequests(),
      escalated: accumulator.isEscalated(),
      messageMetadata: accumulator.getMessageMetadata(),
      stateDelta: accumulator.getStateDelta(),
      artifactDelta: accumulator.getArtifactDelta(),
      agentInfo: accumulator.getAgentInfo(),
    };
  };

  const artifactBaseUrl = (sessionId: string) =>
    `${baseUrl}/${encodeURIComponent(sessionId)}/artifacts`;

  const artifacts: AdkSessionAdapterResult["artifacts"] = {
    async list(sessionId) {
      const headers = await getHeaders();
      const res = await fetch(artifactBaseUrl(sessionId), { headers });
      if (!res.ok) throw new Error(`Failed to list artifacts: ${res.status}`);
      return parseAdkArtifactListResponse(await res.json());
    },

    async load(sessionId, artifactName, version?) {
      const headers = await getHeaders();
      let url = `${artifactBaseUrl(sessionId)}/${encodeURIComponent(artifactName)}`;
      if (version != null) url += `/versions/${version}`;
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Failed to load artifact: ${res.status}`);
      return parseAdkArtifactResponse(await res.json());
    },

    async listVersions(sessionId, artifactName) {
      const headers = await getHeaders();
      const url = `${artifactBaseUrl(sessionId)}/${encodeURIComponent(artifactName)}/versions`;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        throw new Error(`Failed to list artifact versions: ${res.status}`);
      }
      return parseAdkArtifactVersionsResponse(await res.json());
    },

    async delete(sessionId, artifactName) {
      const headers = await getHeaders();
      const url = `${artifactBaseUrl(sessionId)}/${encodeURIComponent(artifactName)}`;
      const res = await fetch(url, { method: "DELETE", headers });
      if (!res.ok && res.status !== 404) {
        throw new Error(`Failed to delete artifact: ${res.status}`);
      }
    },
  };

  return { adapter, load, artifacts };
}
