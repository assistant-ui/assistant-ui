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
  /** The host must authorize and atomically rewind the session before resolving. */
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
    let customMetadata = parsed.customMetadata;
    if (checkpointId !== undefined) {
      if (!runner.rewindAsync || !runner.appName || !runner.sessionService) {
        return new Response("The ADK runner does not support session rewind.", {
          status: 409,
        });
      }
      const session = await runner.sessionService.getSession({
        appName: runner.appName,
        userId,
        sessionId,
      });
      const input = readInvocationInput(session, checkpointId);
      // A proxy client without a replacement discriminator sent one empty text part for reload.
      const reload =
        parsed.type === "message" &&
        (parsed.replacement === "reload" ||
          (parsed.replacement === undefined &&
            customMetadata === undefined &&
            parsed.parts?.length === 1 &&
            parsed.parts[0]?.text === "" &&
            Object.keys(parsed.parts[0]).length === 1));
      if (reload) {
        newMessage.parts = input.parts;
        customMetadata = { [ADK_MESSAGE_ID_METADATA_KEY]: input.messageId };
      } else {
        newMessage.parts.unshift(
          ...input.parts.filter((part) => part.functionResponse),
        );
      }
      req.signal.throwIfAborted();
      await runner.rewindAsync({
        userId,
        sessionId,
        rewindBeforeInvocationId: checkpointId,
      });
    } else {
      await ensureRunnerSession(runner, userId, sessionId);
    }

    const run = () =>
      runner.runAsync({
        userId,
        sessionId,
        newMessage,
        ...(stateDelta != null && { stateDelta }),
        ...(customMetadata !== undefined && { customMetadata }),
        ...(runConfig != null && { runConfig }),
      });

    // After a committed rewind even a synchronous run failure must reach the client as an SSE error.
    async function* replacementEvents() {
      yield* run();
    }
    const response = adkEventStream(
      checkpointId !== undefined ? replacementEvents() : run(),
      options.onError ? { onError: options.onError } : undefined,
    );
    if (checkpointId !== undefined)
      response.headers.set(ADK_REWOUND_HEADER, "1");
    return response;
  };
}
