import { ADK_REWOUND_HEADER, readInvocationInput } from "../adkRewind";
import { ADK_MESSAGE_ID_METADATA_KEY } from "../messageIdMetadataKey";
import { parseAdkRequest, toAdkContent } from "./parseAdkRequest";
import { adkEventStream, type AdkEventStreamOptions } from "./adkEventStream";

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
  };
  /** Resolve only after committing the replacement, or replay a matching committed request. */
  runFromCheckpoint?(options: {
    userId: string;
    sessionId: string;
    checkpointId: string;
    replacement: "edit" | "reload";
    /** Stable run inputs for comparing retries, excluding the newly assigned message ID. */
    input: Record<string, unknown>;
    signal: AbortSignal;
    /** Call on the authorized session before rewinding to obtain the run arguments. */
    prepare(session: unknown): Record<string, unknown>;
  }): Promise<ReturnType<AdkRunner["runAsync"]>>;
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
 * import { StreamingMode } from '@google/adk';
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
 *   resolveRunConfig: () => ({ streamingMode: StreamingMode.SSE }),
 * });
 * ```
 */
export function createAdkApiRoute(
  options: CreateAdkApiRouteOptions,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    const parsed = await parseAdkRequest(req);
    const newMessage = toAdkContent(parsed);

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

    const { runner } = options;
    const { checkpointId } = parsed.config;
    const input = {
      newMessage,
      ...(stateDelta != null && { stateDelta }),
      ...(runConfig != null && { runConfig }),
    };
    const runArgs = {
      userId,
      sessionId,
      ...input,
      abortSignal: req.signal,
      ...(parsed.customMetadata !== undefined && {
        customMetadata: parsed.customMetadata,
      }),
    };
    const streamOptions = options.onError
      ? { onError: options.onError }
      : undefined;
    if (checkpointId === undefined) {
      await ensureRunnerSession(runner, userId, sessionId);
      return adkEventStream(runner.runAsync(runArgs), streamOptions);
    }
    if (!runner.runFromCheckpoint) {
      return new Response("The ADK runner does not support session rewind.", {
        status: 409,
      });
    }

    // A proxy reload without a discriminator carries one empty text part.
    const reload =
      parsed.type === "message" &&
      (parsed.replacement === "reload" ||
        (parsed.replacement === undefined &&
          parsed.customMetadata === undefined &&
          parsed.parts?.length === 1 &&
          parsed.parts[0]?.text === "" &&
          Object.keys(parsed.parts[0]).length === 1));
    req.signal.throwIfAborted();
    const events = await runner.runFromCheckpoint({
      userId,
      sessionId,
      checkpointId,
      replacement: reload ? "reload" : "edit",
      input,
      signal: req.signal,
      prepare(session) {
        const original = readInvocationInput(session, checkpointId);
        const parts = reload
          ? original.parts
          : [
              ...original.parts.filter((part) => part.functionResponse),
              ...newMessage.parts,
            ];
        return {
          ...runArgs,
          newMessage: { role: "user", parts },
          ...(reload && {
            customMetadata: {
              [ADK_MESSAGE_ID_METADATA_KEY]: original.messageId,
            },
          }),
        };
      },
    });
    const response = adkEventStream(events, streamOptions);
    response.headers.set(ADK_REWOUND_HEADER, "1");
    return response;
  };
}
