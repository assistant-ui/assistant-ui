import { isRecord } from "@assistant-ui/core/internal";
import { parseAdkRequest, toAdkContent } from "./parseAdkRequest";
import { adkEventStream, type AdkEventStreamOptions } from "./adkEventStream";
import { ADK_MESSAGE_ID_METADATA_KEY } from "../messageIdMetadataKey";

/**
 * Loose runner type matching the ADK SDK's Runner interface.
 * Avoids requiring `@google/adk` as a dependency.
 */
type AdkRunner = {
  readonly appName?: string;
  readonly sessionService?: {
    getSession(options: {
      appName: string;
      userId: string;
      sessionId: string;
    }): Promise<unknown | undefined>;
    createSession(options: {
      appName: string;
      userId: string;
      sessionId: string;
    }): Promise<unknown>;
    deleteSession?(options: {
      appName: string;
      userId: string;
      sessionId: string;
    }): Promise<void>;
    appendEvent?(options: {
      session: unknown;
      event: unknown;
    }): Promise<unknown>;
  };
  rewindAsync?(options: {
    userId: string;
    sessionId: string;
    rewindBeforeInvocationId: string;
  }): Promise<void>;
  runAsync(
    options: Record<string, unknown>,
  ): AsyncGenerator<any, void, undefined>;
};

type AdkSessionService = NonNullable<AdkRunner["sessionService"]>;

const pendingSessions = new WeakMap<
  AdkSessionService,
  Map<string, Promise<void>>
>();

const ensureRunnerSession = async (
  runner: AdkRunner,
  userId: string,
  sessionId: string,
) => {
  const { appName, sessionService } = runner;
  if (!appName || !sessionService) return;

  let serviceSessions = pendingSessions.get(sessionService);
  if (!serviceSessions) {
    serviceSessions = new Map();
    pendingSessions.set(sessionService, serviceSessions);
  }

  const key = JSON.stringify([appName, userId, sessionId]);
  let pending = serviceSessions.get(key);
  if (!pending) {
    pending = (async () => {
      const session = await sessionService.getSession({
        appName,
        userId,
        sessionId,
      });
      if (!session) {
        try {
          await sessionService.createSession({ appName, userId, sessionId });
        } catch (error) {
          const existing = await sessionService.getSession({
            appName,
            userId,
            sessionId,
          });
          if (!existing) throw error;
        }
      }
    })();
    serviceSessions.set(key, pending);
  }

  try {
    await pending;
  } finally {
    if (serviceSessions.get(key) === pending) serviceSessions.delete(key);
  }
};

type SessionEvent = Record<string, unknown>;

const eventInvocationId = (event: SessionEvent): unknown =>
  "invocationId" in event ? event.invocationId : event.invocation_id;

const sessionEventsOf = (session: unknown): SessionEvent[] =>
  isRecord(session) && Array.isArray(session.events)
    ? session.events.filter(isRecord)
    : [];

/** The user input that started an invocation, for resubmitting it on reload. */
const readCheckpointInput = (
  events: SessionEvent[],
  checkpointId: string,
): { parts: Array<Record<string, unknown>>; messageId: string } => {
  const input = events.find(
    (event) =>
      event.author === "user" &&
      eventInvocationId(event) === checkpointId &&
      isRecord(event.content) &&
      Array.isArray(event.content.parts) &&
      event.content.parts.length > 0,
  );
  const parts =
    input && isRecord(input.content) && Array.isArray(input.content.parts)
      ? input.content.parts.filter(isRecord)
      : [];
  if (!input || parts.length === 0) {
    throw new Error(
      "The rewound ADK session is missing the invocation's user input.",
    );
  }
  const storedId = isRecord(input.customMetadata)
    ? input.customMetadata[ADK_MESSAGE_ID_METADATA_KEY]
    : undefined;
  const messageId =
    typeof storedId === "string" && storedId
      ? storedId
      : typeof input.id === "string"
        ? input.id
        : "";
  return { parts, messageId };
};

/**
 * Rewinds the session to before `checkpointId`, mirroring direct mode: the
 * replacement run does not start when the rewind cannot be applied, so an
 * edit never runs against the history it was meant to replace. Runners with
 * `rewindAsync` use it; others fall back to recreating the session from the
 * events before the checkpoint, which rebuilds the same session state.
 */
const rewindRunnerSession = async (
  runner: AdkRunner,
  userId: string,
  sessionId: string,
  checkpointId: string,
) => {
  const { appName, sessionService } = runner;
  if (!appName || !sessionService) {
    throw new Error(
      "ADK session rewind requires the runner to expose appName and sessionService.",
    );
  }
  const session = await sessionService.getSession({
    appName,
    userId,
    sessionId,
  });
  const events = sessionEventsOf(session);
  const checkpointIndex = events.findIndex(
    (event) => eventInvocationId(event) === checkpointId,
  );
  if (checkpointIndex === -1) {
    throw new Error(
      `ADK session rewind failed: invocation ${checkpointId} not found in session ${sessionId}.`,
    );
  }
  const input = readCheckpointInput(events, checkpointId);

  if (runner.rewindAsync) {
    await runner.rewindAsync({
      userId,
      sessionId,
      rewindBeforeInvocationId: checkpointId,
    });
  } else if (sessionService.deleteSession && sessionService.appendEvent) {
    await sessionService.deleteSession({ appName, userId, sessionId });
    const rewound = await sessionService.createSession({
      appName,
      userId,
      sessionId,
    });
    for (const event of events.slice(0, checkpointIndex)) {
      await sessionService.appendEvent({ session: rewound, event });
    }
  } else {
    throw new Error(
      "ADK session rewind requires Runner.rewindAsync or a session service with deleteSession and appendEvent.",
    );
  }
  return input;
};

/** A reload forwards an empty message; an edit always carries its message ID. */
const isEmptyContent = (content: {
  parts: Array<Record<string, unknown>>;
}): boolean =>
  content.parts.length === 1 &&
  content.parts[0]!.text === "" &&
  Object.keys(content.parts[0]!).length === 1;

export type CreateAdkApiRouteOptions = {
  /**
   * ADK Runner instance.
   */
  runner: AdkRunner;

  /**
   * User ID to use for the ADK session. Production routes should resolve this
   * from the authenticated request. A static value is suitable only for a
   * single-user development route.
   */
  userId: string | ((req: Request) => string | Promise<string>);

  /**
   * Session ID to use. Can be a static string or a function
   * that validates or transforms the client thread ID sent by
   * `createAdkStream`. The client value is an identifier, not authorization;
   * scope access with an authenticated `userId`.
   */
  sessionId:
    | string
    | ((
        req: Request,
        clientSessionId: string | undefined,
      ) => string | Promise<string>);

  /**
   * Validates or replaces the client-provided ADK run configuration.
   * Client values are ignored unless this resolver is provided.
   */
  resolveRunConfig?:
    | ((req: Request, runConfig: unknown) => unknown | Promise<unknown>)
    | undefined;

  /**
   * Validates or replaces the client-provided ADK state delta.
   * Client values are ignored unless this resolver is provided. In particular,
   * `app:` and `user:` keys affect state beyond the current session.
   */
  resolveStateDelta?:
    | ((
        req: Request,
        stateDelta: Record<string, unknown> | undefined,
      ) =>
        | Record<string, unknown>
        | undefined
        | Promise<Record<string, unknown> | undefined>)
    | undefined;

  /**
   * Error handler for stream errors.
   */
  onError?: AdkEventStreamOptions["onError"];
};

/**
 * Creates a request handler that combines `parseAdkRequest`, `toAdkContent`,
 * and `adkEventStream` into a single function.
 *
 * @example Next.js App Router
 * ```ts
 * import { createAdkApiRoute } from '@assistant-ui/react-google-adk/server';
 * import { runner } from './agent';
 * import { requireUser } from './auth';
 *
 * export const POST = createAdkApiRoute({
 *   runner,
 *   userId: async (req) => (await requireUser(req)).id,
 *   sessionId: (_req, clientSessionId) => {
 *     if (!clientSessionId) throw new Error("Missing ADK session ID");
 *     return clientSessionId;
 *   },
 * });
 * ```
 */
export function createAdkApiRoute(
  options: CreateAdkApiRouteOptions,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    const parsed = await parseAdkRequest(req);
    let newMessage = toAdkContent(parsed);
    let customMetadata = parsed.customMetadata;

    const userId =
      typeof options.userId === "function"
        ? await options.userId(req)
        : options.userId;

    const sessionId =
      typeof options.sessionId === "function"
        ? await options.sessionId(req, parsed.sessionId)
        : options.sessionId;

    const runConfig = options.resolveRunConfig
      ? await options.resolveRunConfig(req, parsed.config.runConfig)
      : undefined;
    const stateDelta = options.resolveStateDelta
      ? await options.resolveStateDelta(req, parsed.stateDelta)
      : undefined;

    await ensureRunnerSession(options.runner, userId, sessionId);

    const checkpointId = parsed.config.checkpointId;
    if (checkpointId !== undefined) {
      const input = await rewindRunnerSession(
        options.runner,
        userId,
        sessionId,
        checkpointId,
      );
      if (parsed.type === "message") {
        if (customMetadata === undefined && isEmptyContent(newMessage)) {
          // Reload: resubmit the input the rewound invocation started with.
          newMessage = { role: "user", parts: input.parts };
          customMetadata = {
            [ADK_MESSAGE_ID_METADATA_KEY]: input.messageId,
          };
        } else {
          // Edit: keep the original invocation's function responses, as
          // direct mode does, so tool results survive the replacement.
          newMessage = {
            role: "user",
            parts: [
              ...input.parts.filter((part) => part.functionResponse),
              ...newMessage.parts,
            ],
          };
        }
      }
    }

    const events = options.runner.runAsync({
      userId,
      sessionId,
      newMessage,
      ...(stateDelta != null && { stateDelta }),
      ...(customMetadata !== undefined && { customMetadata }),
      ...(runConfig != null && { runConfig }),
    });

    return adkEventStream(
      events,
      options.onError ? { onError: options.onError } : undefined,
    );
  };
}
