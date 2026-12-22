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
      state?: Record<string, unknown>;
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

const sessionRunLocks = new WeakMap<object, Map<string, Promise<void>>>();

/**
 * Serializes runs and rewinds for one session within this process, so a
 * rewind never interleaves with a run that is still appending events. The
 * lock is held until the run's event stream finishes or is cancelled.
 */
const acquireSessionLock = async (
  runner: AdkRunner,
  userId: string,
  sessionId: string,
): Promise<() => void> => {
  const owner: object = runner.sessionService ?? runner;
  let locks = sessionRunLocks.get(owner);
  if (!locks) {
    locks = new Map();
    sessionRunLocks.set(owner, locks);
  }
  const key = JSON.stringify([runner.appName ?? "", userId, sessionId]);
  const previous = locks.get(key) ?? Promise.resolve();
  let releaseCurrent!: () => void;
  const current = new Promise<void>((resolve) => {
    releaseCurrent = resolve;
  });
  const tail = previous.then(() => current);
  locks.set(key, tail);
  await previous;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    releaseCurrent();
    if (locks.get(key) === tail) locks.delete(key);
  };
};

type SessionEvent = Record<string, unknown>;

const eventInvocationId = (event: SessionEvent): unknown =>
  "invocationId" in event ? event.invocationId : event.invocation_id;

const eventDelta = (
  event: SessionEvent,
  camelKey: string,
  snakeKey: string,
): Record<string, unknown> => {
  if (!isRecord(event.actions)) return {};
  const delta = event.actions[camelKey] ?? event.actions[snakeKey];
  return isRecord(delta) ? delta : {};
};

const eventStateDelta = (event: SessionEvent): Record<string, unknown> =>
  eventDelta(event, "stateDelta", "state_delta");

const eventArtifactDelta = (event: SessionEvent): Record<string, unknown> =>
  eventDelta(event, "artifactDelta", "artifact_delta");

const isSessionScopedKey = (key: string): boolean =>
  !key.startsWith("app:") &&
  !key.startsWith("user:") &&
  !key.startsWith("temp:");

/**
 * Session state set outside the event log (for example at session creation)
 * is invisible to delta replay, so it is carried into the recreated session.
 */
const untouchedSessionState = (
  session: unknown,
  events: SessionEvent[],
): Record<string, unknown> => {
  if (!isRecord(session) || !isRecord(session.state)) return {};
  const touched = new Set<string>();
  for (const event of events) {
    for (const key of Object.keys(eventStateDelta(event))) {
      if (isSessionScopedKey(key)) touched.add(key);
    }
  }
  return Object.fromEntries(
    Object.entries(session.state).filter(
      ([key]) => isSessionScopedKey(key) && !touched.has(key),
    ),
  );
};

/**
 * A session-scoped key first updated by a discarded invocation may have held
 * a value seeded at session creation, which delta replay cannot restore:
 * the current state only shows the discarded value, or nothing when the
 * discarded delta cleared the key. Such keys make the fallback refuse
 * instead of silently dropping the seeded value.
 */
const unrecoverableSeededKeys = (
  session: unknown,
  kept: SessionEvent[],
  discarded: SessionEvent[],
): string[] => {
  const state =
    isRecord(session) && isRecord(session.state) ? session.state : {};
  const keptKeys = new Set<string>();
  for (const event of kept) {
    for (const key of Object.keys(eventStateDelta(event))) {
      if (isSessionScopedKey(key)) keptKeys.add(key);
    }
  }
  const unrecoverable = new Set<string>();
  for (const event of discarded) {
    for (const [key, value] of Object.entries(eventStateDelta(event))) {
      if (!isSessionScopedKey(key) || keptKeys.has(key)) continue;
      if (key in state || value === null || value === undefined) {
        unrecoverable.add(key);
      }
    }
  }
  return [...unrecoverable].sort();
};

const sessionEventsOf = (session: unknown): SessionEvent[] =>
  isRecord(session) && Array.isArray(session.events)
    ? session.events.filter(isRecord)
    : [];

const eventLogKey = (events: SessionEvent[]): string =>
  events
    .map((event) =>
      typeof event.id === "string"
        ? event.id
        : `${String(eventInvocationId(event))}:${String(event.author)}`,
    )
    .join("\n");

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
 * Replaying an event reapplies its state delta, so shared `app:`/`user:`
 * keys are stripped from the replayed copy: reapplying a retained event's
 * older shared value would overwrite a newer one from another session, and
 * ADK rewind leaves shared state untouched.
 */
const withoutSharedStateDelta = (event: SessionEvent): SessionEvent => {
  if (!isRecord(event.actions)) return event;
  const key =
    "stateDelta" in event.actions
      ? "stateDelta"
      : "state_delta" in event.actions
        ? "state_delta"
        : undefined;
  if (key === undefined || !isRecord(event.actions[key])) return event;
  const delta = event.actions[key];
  const sessionDelta = Object.fromEntries(
    Object.entries(delta).filter(
      ([stateKey]) =>
        !stateKey.startsWith("app:") && !stateKey.startsWith("user:"),
    ),
  );
  if (Object.keys(sessionDelta).length === Object.keys(delta).length)
    return event;
  return { ...event, actions: { ...event.actions, [key]: sessionDelta } };
};

/**
 * Rewinds the session to before `checkpointId`, mirroring direct mode: the
 * replacement run does not start when the rewind cannot be applied, so an
 * edit never runs against the history it was meant to replace. Runners with
 * `rewindAsync` use it; others fall back to recreating the session from the
 * events before the checkpoint. Replaying those events rebuilds the
 * pre-checkpoint session state, and `app:`/`user:` state is left as-is,
 * matching ADK rewind semantics, which restore session-level resources
 * only. The fallback refuses when a discarded invocation changed artifacts,
 * because artifact versions cannot be rolled back through the session
 * service, and it restores the original session when recreation fails
 * after the delete, so a failed rewind never loses history. The fallback
 * re-reads the session immediately before deleting it and aborts when the
 * event log changed since the snapshot, because the session-service
 * interface offers no cross-process lock or compare-and-swap: a writer in
 * another process appending between snapshot and delete would otherwise
 * lose its turn to the replay, and no session-service operation here can
 * make the check and the delete atomic. The fallback therefore runs only
 * when the caller opts in with `allowDestructiveRewindFallback`, asserting
 * that one process owns the session; otherwise it refuses and the runner
 * must provide `rewindAsync`, whose storage layer owns that race. It also
 * refuses when a discarded invocation first updated a session-scoped key
 * that may have been seeded at creation, because replay cannot restore
 * the seeded value.
 */
const rewindRunnerSession = async (
  runner: AdkRunner,
  userId: string,
  sessionId: string,
  checkpointId: string,
  allowDestructiveFallback: boolean,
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
  } else if (
    allowDestructiveFallback &&
    sessionService.deleteSession &&
    sessionService.appendEvent
  ) {
    const discarded = events.slice(checkpointIndex);
    if (
      discarded.some(
        (event) => Object.keys(eventArtifactDelta(event)).length > 0,
      )
    ) {
      throw new Error(
        "ADK session rewind requires Runner.rewindAsync when a discarded invocation changed artifacts.",
      );
    }
    const seededKeys = unrecoverableSeededKeys(
      session,
      events.slice(0, checkpointIndex),
      discarded,
    );
    if (seededKeys.length > 0) {
      throw new Error(
        `ADK session rewind requires Runner.rewindAsync when a discarded invocation first updated session state (${seededKeys.join(", ")}), because a value seeded at session creation cannot be restored by replaying the kept events.`,
      );
    }
    const initialState = untouchedSessionState(session, events);
    let deleted = false;
    const rebuild = async (
      replay: SessionEvent[],
      validateSnapshot = false,
    ) => {
      if (validateSnapshot) {
        const current = await sessionService.getSession({
          appName,
          userId,
          sessionId,
        });
        if (eventLogKey(sessionEventsOf(current)) !== eventLogKey(events)) {
          throw new Error(
            "ADK session rewind aborted: the session changed after it was read, so the fallback would discard events it never saw. Retry the edit, or use Runner.rewindAsync for sessions shared across processes.",
          );
        }
      }
      await sessionService.deleteSession!({ appName, userId, sessionId });
      deleted = true;
      const rebuilt = await sessionService.createSession({
        appName,
        userId,
        sessionId,
        ...(Object.keys(initialState).length > 0 && { state: initialState }),
      });
      for (const event of replay) {
        await sessionService.appendEvent!({
          session: rebuilt,
          event: withoutSharedStateDelta(event),
        });
      }
    };
    try {
      await rebuild(events.slice(0, checkpointIndex), true);
    } catch (error) {
      if (!deleted) throw error;
      try {
        await rebuild(events);
      } catch (restoreError) {
        throw new Error(
          `ADK session rewind failed (${error instanceof Error ? error.message : String(error)}) and restoring the original session also failed (${restoreError instanceof Error ? restoreError.message : String(restoreError)}).`,
        );
      }
      throw error;
    }
  } else if (sessionService.deleteSession && sessionService.appendEvent) {
    throw new Error(
      "ADK session rewind requires Runner.rewindAsync. The delete-and-recreate fallback is destructive and cannot be made atomic against writers in other processes sharing the session service, so it runs only when the route sets allowDestructiveRewindFallback, asserting that a single process owns the session.",
    );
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
   * Allows rewinding by deleting and recreating the session when the
   * runner has no `rewindAsync`. That fallback cannot be made atomic
   * against writers in other processes sharing the session service: an
   * event appended by another process between the fallback's validation
   * read and its delete would be erased. Enable it only when a single
   * process owns each session; otherwise provide a runner with
   * `rewindAsync`. Defaults to `false`, which fails checkpoint requests
   * instead of risking session history.
   */
  allowDestructiveRewindFallback?: boolean | undefined;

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

    const releaseSessionLock = await acquireSessionLock(
      options.runner,
      userId,
      sessionId,
    );
    try {
      await ensureRunnerSession(options.runner, userId, sessionId);
      const checkpointId = parsed.config.checkpointId;
      if (checkpointId !== undefined) {
        const input = await rewindRunnerSession(
          options.runner,
          userId,
          sessionId,
          checkpointId,
          options.allowDestructiveRewindFallback ?? false,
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
      // An explicit iterator, not an async generator wrapper: cancelling
      // before the first pull calls return() on an unstarted generator
      // without entering its body, so a finally there would never release
      // the lock.
      const lockedEvents: AsyncGenerator<any, void, undefined> = {
        async next(...args: [] | [undefined]) {
          try {
            const result = await events.next(...args);
            if (result.done) releaseSessionLock();
            return result;
          } catch (error) {
            releaseSessionLock();
            throw error;
          }
        },
        async return(value) {
          try {
            return await events.return(value);
          } finally {
            releaseSessionLock();
          }
        },
        async throw(error) {
          try {
            return await events.throw(error);
          } finally {
            releaseSessionLock();
          }
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };

      return adkEventStream(
        lockedEvents,
        options.onError ? { onError: options.onError } : undefined,
      );
    } catch (error) {
      releaseSessionLock();
      throw error;
    }
  };
}
