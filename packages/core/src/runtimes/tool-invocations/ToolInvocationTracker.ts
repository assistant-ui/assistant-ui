declare const process: { env: { NODE_ENV?: string } };

import {
  createAssistantStreamController,
  type ToolCallStreamController,
  ToolResponse,
  unstable_toolResultStream,
  type Tool,
  type ToolModelContentPart,
  type ToolResultStreamOptions,
} from "assistant-stream";
import {
  AssistantMetaTransformStream,
  type ReadonlyJSONValue,
} from "assistant-stream/utils";
import { isJSONValueEqual } from "../../utils/json/is-json-equal";
import type { ThreadMessage, ToolCallMessagePart } from "../../types/message";
import { hasFinalResult } from "../../runtime/utils/tool-call-result";
import {
  walkToolCallTree,
  type ToolCallTreeEntry,
} from "../../runtime/utils/tool-call-tree";

const TOOL_EXECUTION_ID = Symbol.for("assistant-stream.tool-execution-id");

/**
 * The promise `ToolInvocationTracker.abort()` returns when no execution is in
 * flight, so a caller can skip the await instead of yielding a tick.
 */
export const NO_TOOL_EXECUTIONS: Promise<void> = Promise.resolve();

/**
 * Streaming execution state for a frontend tool.
 */
export type ToolExecutionStatus =
  | { type: "executing" }
  | {
      type: "interrupt";
      payload: { type: "human"; payload: unknown };
    };

export type AddToolResultCommand = {
  readonly type: "add-tool-result";
  readonly toolCallId: string;
  readonly toolName: string;
  readonly result: ReadonlyJSONValue;
  readonly isError: boolean;
  readonly artifact?: ReadonlyJSONValue;
  readonly modelContent?: readonly ToolModelContentPart[];
};

type ToolCallEntry = {
  toolName: string;
  argsText: string;
  hasResult: boolean;
  executionId?: symbol;
  skipExecute?: boolean;
  discarded?: boolean;
  executeStarted?: boolean;
  /** The args changed after the call was handed over (A.4). */
  argsChangedAfterHandover?: boolean;
  /** The execution ended and its result chunk has not been handled yet. */
  awaitingResult?: boolean;
} & (
  | {
      /** Restored phase — observed during a history-load snapshot. */
      controller?: undefined;
      argsComplete?: undefined;
      /** Args of the other restored parts that share this id (C.7). */
      otherArgsTexts?: Set<string>;
    }
  | {
      /** Active phase — chunks are flowing through `controller`. */
      controller: ToolCallStreamController;
      argsComplete: boolean;
      clientOwned: boolean;
      /** Stays deferred until a settled snapshot releases the call or supplies a result. */
      ownershipDeferred: boolean;
      /** A run above the call ended in an error. Latched until a run takes its message up again. */
      runFailed: boolean;
    }
);

type SettledResolver = {
  executionIds: ReadonlySet<symbol>;
  resolve: () => void;
};

const isArgsTextComplete = (argsText: string) => {
  try {
    JSON.parse(argsText);
    return true;
  } catch {
    return false;
  }
};

const parseArgsText = (argsText: string) => {
  try {
    return JSON.parse(argsText);
  } catch {
    return undefined;
  }
};

export const isEquivalentCompleteArgsText = (
  previous: string,
  next: string,
) => {
  const previousValue = parseArgsText(previous);
  const nextValue = parseArgsText(next);
  if (previousValue === undefined || nextValue === undefined) return false;
  return isJSONValueEqual(previousValue, nextValue);
};

/**
 * The state of the runs a call depends on, taken from the status of its own
 * message and of every message that one is nested under. A parent run that is
 * cut off takes its child runs with it, so one failed run on the way up wins
 * over any that is still running.
 */
const getRunState = (
  toolCall: ToolCallTreeEntry,
): "failed" | "running" | undefined => {
  let running = false;
  for (
    let entry: ToolCallTreeEntry | undefined = toolCall;
    entry;
    entry = entry.parent
  ) {
    const status = entry.message.status;
    if (status?.type === "incomplete" && status.reason === "error")
      return "failed";
    if (status?.type === "running") running = true;
  }
  return running ? "running" : undefined;
};

const getToolExecutionId = (value: object): symbol | undefined =>
  (value as Record<PropertyKey, unknown>)[TOOL_EXECUTION_ID] as
    | symbol
    | undefined;

/**
 * Plain-class port of the former `useToolInvocations` React hook. Owns the
 * assistant-stream pipeline that drives client-side `streamCall` / `execute`
 * for tool-call parts surfaced by a thread runtime, plus the per-tool-call
 * status map that consumers render against.
 *
 * **Contract**: `streamCall` (and `execute`) fires exactly once per logical
 * `toolCallId`. Args mutations after first completion, result replacement,
 * and result clearing are *not* surfaced through additional `streamCall`
 * invocations — by design — so hosts cannot observe spurious re-fires of
 * side effects. The follow-up `reader.events()` API will expose those
 * post-completion transitions to consumers that opt in. One case differs:
 * when a call's args are replaced before `execute` has been handed the call,
 * the call is begun again at release and `streamCall` fires once more
 * (EDGE_CASES.md A.2).
 *
 * State-transition safety: every public method that observes runtime state
 * (`setState`, `reset`, `abort`, `resume`) wraps its work in try/catch and
 * logs to `console.error` rather than throwing. The tracker is built into
 * the hot message-processing path, so a malformed snapshot must never crash
 * the host runtime. See ./EDGE_CASES.md for the known non-trivial state
 * transitions and what each does today.
 *
 * @deprecated Internal — for framework bindings; not a public API. May change without notice.
 */
export class ToolInvocationTracker {
  private readonly _getTools: () => Record<string, Tool> | undefined;
  private readonly _callbacks: ToolInvocationTracker.Callbacks;
  private readonly _isClientToolCall:
    | ((toolCall: ToolCallMessagePart) => boolean | undefined)
    | undefined;

  private readonly _entries = new Map<string, ToolCallEntry>();
  private readonly _humanInput = new Map<
    string,
    {
      executionId: symbol;
      resolve: (payload: unknown) => void;
      reject: (reason: unknown) => void;
    }
  >();
  private readonly _executing = new Set<symbol>();
  /**
   * Tool calls whose turn ended before their `execute` started. Held here
   * rather than on the entry because an entry is rebuilt whenever a snapshot
   * re-creates the call, and this is the one reason to skip that no later
   * snapshot carries.
   */
  private readonly _discardedToolCallIds = new Set<string>();
  /**
   * Tool calls that `restore()` named and no snapshot has shown so far. Only
   * the id is kept, not a restored entry: a host may serialize a call again
   * before it shows it, and later snapshots have to be compared against the
   * form the snapshot carried, not the one that was handed over.
   */
  private readonly _pendingRestoreToolCallIds = new Set<string>();
  private readonly _settledResolvers: SettledResolver[] = [];

  private _statuses = new Map<string, ToolExecutionStatus>();

  private _ac: AbortController = new AbortController();
  private _retiredAc: AbortController | undefined;
  private _pendingRestore = true;

  /** Cached last snapshot, used to skip processing on identical re-renders. */
  private _lastSnapshot: ToolInvocationTracker.Snapshot | null = null;
  private _isRunning = false;

  private _controller!: ReturnType<typeof createAssistantStreamController>[1];

  /**
   * Set when the assistant-stream pipeline has died (errored out via
   * `.pipeTo(...).catch(...)`). The next `setState` re-initializes the
   * pipeline and demotes each active entry that reached the executor to
   * restored, so it survives the restart without re-firing `streamCall`.
   * A restart is an execution boundary like `reset()`: an entry that had
   * not reached it starts over and fires once there (F.4). Capped at a
   * single auto-restart per session — repeated failures keep the tracker
   * dead with a more visible error.
   */
  private _pipelineDead = false;
  private _pipelineRestartUsed = false;

  constructor(
    getTools: () => Record<string, Tool> | undefined,
    callbacks: ToolInvocationTracker.Callbacks,
    isClientToolCall?: (toolCall: ToolCallMessagePart) => boolean | undefined,
  ) {
    this._getTools = getTools;
    this._callbacks = callbacks;
    this._isClientToolCall = isClientToolCall;

    this._initPipeline();
  }

  /**
   * Build the assistant-stream pipeline. Called once from the constructor
   * and at most once again if `_pipelineDead` is set (see F.4 in
   * EDGE_CASES.md).
   */
  private _initPipeline(): void {
    const [stream, controller] = createAssistantStreamController();
    this._controller = controller;

    const human = (
      toolCallId: string,
      payload: unknown,
      executionId?: symbol,
    ) => this._onHumanInput(toolCallId, payload, executionId);
    const transform = unstable_toolResultStream(
      () => this._getWrappedTools(),
      () => this._ac.signal,
      human,
      {
        onExecutionStart: (id: string, name: string, executionId?: symbol) =>
          this._onExecutionStart(id, name, executionId),
        onExecutionEnd: (
          id: string,
          _name: string,
          executionId?: symbol,
          resultEnqueued?: boolean,
        ) => this._onExecutionEnd(id, executionId, resultEnqueued),
      } as ToolResultStreamOptions,
    );

    stream
      .pipeThrough(transform)
      .pipeThrough(new AssistantMetaTransformStream())
      .pipeTo(
        new WritableStream({
          write: (chunk) => {
            try {
              if (chunk.type !== "result") return;
              this._handleResultChunk(chunk);
            } catch (err) {
              console.error(
                "[ToolInvocationTracker] result chunk handling failed",
                err,
              );
            }
          },
        }),
      )
      .catch((err) => {
        console.error(
          "[ToolInvocationTracker] stream pipeline failed; will attempt single restart on next setState",
          err,
        );
        this._pipelineDead = true;
        // A dead pipeline delivers no more result chunks.
        for (const [toolCallId, entry] of this._entries) {
          if (!entry.awaitingResult) continue;
          entry.awaitingResult = false;
          this._deleteStatus(toolCallId);
        }
      });
  }

  // ───────────────────────── public API ─────────────────────────

  /**
   * Feed the next observed snapshot into the tracker. Called from the host
   * runtime whenever its message list / running state changes.
   */
  public setState(snapshot: ToolInvocationTracker.Snapshot): void {
    try {
      // Recover from a dead pipeline before processing anything. Entries
      // that reached the executor are demoted to "restored" so the rebuilt
      // pipeline does not re-fire `streamCall` for them; the rest start over
      // across the boundary the restart opens (F.4).
      if (this._pipelineDead) {
        if (this._pipelineRestartUsed) {
          // Already retried once and failed again. Stay dead.
          return;
        }
        this._pipelineRestartUsed = true;
        this._pipelineDead = false;

        // A restart is an execution boundary. Capture the old associations
        // before demotion, because demotion intentionally removes them from
        // restored entries.
        const abandonedToolCallIds = new Set<string>();
        for (const [toolCallId, entry] of this._entries) {
          if (entry.executionId && this._executing.has(entry.executionId)) {
            abandonedToolCallIds.add(toolCallId);
          }
        }

        this._demoteEntriesToRestored();
        this._executing.clear();
        // Pending human requests share this signal and must remain resumable.
        if (this._humanInput.size === 0) this._ac.abort();
        else this._retiredAc = this._ac;
        this._ac = new AbortController();

        const nextStatuses = new Map(this._statuses);
        for (const toolCallId of abandonedToolCallIds) {
          if (!this._humanInput.has(toolCallId)) {
            nextStatuses.delete(toolCallId);
          }
        }
        if (nextStatuses.size !== this._statuses.size) {
          this._statuses = nextStatuses;
          this._invokeOnStatusesChange();
        }

        this._resolveSettledResolvers();
        this._initPipeline();
        // Fall through and process the snapshot against the fresh pipeline.
      }

      // Identical snapshot — skip processing entirely. Note: external-store
      // runtimes rebuild the messages array on every adapter update, so this
      // fast-path rarely triggers there; it's primarily for the React-hook
      // shim where state references are stable.
      if (
        this._lastSnapshot &&
        this._lastSnapshot.messages === snapshot.messages &&
        this._lastSnapshot.isRunning === snapshot.isRunning &&
        this._lastSnapshot.isLoading === snapshot.isLoading &&
        (snapshot.isRunning ||
          ![...this._entries.values()].some(
            (entry) => entry.controller && entry.ownershipDeferred,
          ))
      ) {
        return;
      }

      // While the host is still loading initial state, treat every snapshot
      // as historical: tool calls are recorded so the next live snapshot can
      // diff against them, but `streamCall` / `execute` do not fire.
      const restoreFromLoading = snapshot.isLoading === true;
      if (restoreFromLoading) {
        this._pendingRestore = true;
      }

      // E.4 / AF3 — only mark `_lastSnapshot`/`_isRunning` as observed after
      // processing succeeds. If `_processMessages` throws, the next snapshot
      // (even if identical) gets re-processed against the recovered state.
      const previousIsRunning = this._isRunning;
      this._isRunning = snapshot.isRunning;
      try {
        this._processMessages(snapshot.messages, snapshot.discardedToolCallIds);
      } catch (err) {
        this._isRunning = previousIsRunning;
        throw err;
      }
      this._lastSnapshot = snapshot;
      // Hosts often publish loaded messages in the same commit that ends
      // loading, so the first snapshot after loading is history as well.
      this._pendingRestore = restoreFromLoading;
    } catch (err) {
      console.error(
        "[ToolInvocationTracker] setState failed; snapshot dropped",
        err,
      );
    }
  }

  /**
   * Mark the tool calls in `messages` as historical: the snapshot that first
   * shows one of them records it as restored instead of running it. Calls
   * that are active are not marked. Used by callers like `import`, which give
   * the host messages that come back in an ordinary live snapshot.
   */
  public restore(messages: readonly ThreadMessage[]): void {
    try {
      // The host now shows these messages instead of the ones handed over
      // before, so names no snapshot has shown yet no longer apply.
      this._pendingRestoreToolCallIds.clear();
      for (const { part } of walkToolCallTree(messages)) {
        if (this._entries.get(part.toolCallId)?.controller) continue;
        this._pendingRestoreToolCallIds.add(part.toolCallId);
      }
    } catch (err) {
      console.error("[ToolInvocationTracker] restore failed", err);
    }
  }

  /**
   * Reset the tracker so the next observed snapshot is treated as historical.
   * Clears entries and aborts any in-flight executions. Used by callers like
   * `importExternalState` to mark a freshly loaded state as restored.
   */
  public reset(): void {
    try {
      this._pendingRestore = true;
      this._entries.clear();
      this._discardedToolCallIds.clear();
      this._pendingRestoreToolCallIds.clear();
      this._lastSnapshot = null;
      void this.abort();
      // Statuses are cleared synchronously: discarded executions may never
      // settle (aborting hands the signal to the tool, it does not force
      // settlement), and a late settlement of one sibling must not republish
      // the others. `_deleteStatus` no-ops for cleared ids, so post-reset
      // settlements stay silent.
      if (this._statuses.size > 0) {
        this._statuses = new Map();
        this._invokeOnStatusesChange();
      }
    } catch (err) {
      console.error("[ToolInvocationTracker] reset failed", err);
    }
  }

  /**
   * Abort any in-flight `execute()` invocations. Resolves once all of them
   * have settled (or immediately if none are running).
   *
   * `discardPending` additionally kills the calls whose `execute` has not
   * started, for a caller ending the turn rather than interrupting it. The
   * signal cannot reach those: they are waiting on the run to settle (A.10),
   * or their args closed in the same tick and `execute` runs after this
   * installs a fresh controller.
   */
  public abort(options?: { discardPending?: boolean }): Promise<void> {
    try {
      this._humanInput.forEach(({ executionId, reject }, toolCallId) => {
        try {
          reject(new Error("Tool execution aborted"));
        } catch {
          // host rejection handler threw — already in the abort path,
          // swallow so we continue cleaning up.
        }
        this._endHumanRequest(toolCallId, executionId);
      });
      this._humanInput.clear();

      if (options?.discardPending) {
        for (const [toolCallId, entry] of this._entries) {
          if (!entry.controller) continue;
          if (entry.hasResult || entry.executeStarted) continue;
          this._discardedToolCallIds.add(toolCallId);
          entry.skipExecute = true;
          entry.discarded = true;
        }
      }

      this._retiredAc?.abort();
      this._retiredAc = undefined;
      this._ac.abort();
      this._ac = new AbortController();

      if (this._executing.size === 0) return NO_TOOL_EXECUTIONS;
      const executionIds = new Set(this._executing);
      return new Promise<void>((resolve) => {
        this._settledResolvers.push({ executionIds, resolve });
      });
    } catch (err) {
      console.error("[ToolInvocationTracker] abort failed", err);
      return NO_TOOL_EXECUTIONS;
    }
  }

  // A request from streamCall has no execution whose end would clear the
  // status, so the call is only marked executing while one runs, and a request
  // left behind by an earlier execution leaves a newer execution's status alone.
  private _endHumanRequest(toolCallId: string, executionId: symbol) {
    if (this._executing.has(executionId)) {
      this._setStatus(toolCallId, { type: "executing" });
      return;
    }
    const owner = this._entries.get(toolCallId)?.executionId;
    if (owner === undefined || owner === executionId)
      this._deleteStatus(toolCallId);
  }

  private _rejectHumanInput(toolCallId: string, reason: Error): void {
    const handlers = this._humanInput.get(toolCallId);
    if (!handlers) return;
    this._humanInput.delete(toolCallId);
    this._endHumanRequest(toolCallId, handlers.executionId);
    try {
      handlers.reject(reason);
    } catch {
      // host rejection handler threw; the request is already withdrawn
    }
  }

  /**
   * Resolve a pending human-input request for the given tool call. Returns
   * `true` if a pending request was resumed, `false` if the tracker has no
   * outstanding request for that id (the caller should fall back to its own
   * dispatch path).
   */
  public resume(toolCallId: string, payload: unknown): boolean {
    try {
      const handlers = this._humanInput.get(toolCallId);
      if (!handlers) return false;
      this._humanInput.delete(toolCallId);
      this._endHumanRequest(toolCallId, handlers.executionId);
      handlers.resolve(payload);
      return true;
    } catch (err) {
      console.error("[ToolInvocationTracker] resume failed", err);
      return false;
    }
  }

  /**
   * Returns the current tool execution status map. The returned `Map` is
   * the tracker's internal store — do not mutate it. Treat the reference
   * as a snapshot that may be replaced wholesale on the next status
   * transition.
   */
  public getStatuses(): ReadonlyMap<string, ToolExecutionStatus> {
    return this._statuses;
  }

  // ───────────────────── internal: tool wrapping ─────────────────────

  private _getWrappedTools(): Record<string, Tool> | undefined {
    const tools = this._getTools();
    if (!tools) return undefined;

    return Object.fromEntries(
      Object.entries(tools).map(([name, tool]) => {
        const execute = tool.execute;
        const streamCall = tool.streamCall;
        if (execute === undefined && streamCall === undefined)
          return [name, tool];

        const wrappedTool = {
          ...tool,
          ...(execute !== undefined && {
            execute: (...[args, context]: Parameters<typeof execute>) => {
              const executionId = getToolExecutionId(context);
              const entry = this._captureExecution(
                context.toolCallId,
                name,
                executionId,
              );
              if (!entry || entry.skipExecute) {
                return new Promise(() => {}) as never;
              }
              entry.executeStarted = true;
              return execute(args, context);
            },
          }),
          ...(streamCall !== undefined && {
            streamCall: (
              ...[reader, context]: Parameters<typeof streamCall>
            ) => {
              const executionId = getToolExecutionId(context);
              const entry = this._captureExecution(
                context.toolCallId,
                name,
                executionId,
              );
              if (!entry || entry.discarded) return;
              return streamCall(reader, context);
            },
          }),
        } as Tool;
        return [name, wrappedTool];
      }),
    ) as Record<string, Tool>;
  }

  private _captureExecution(
    toolCallId: string,
    toolName: string,
    executionId: symbol | undefined,
  ): ToolCallEntry | undefined {
    if (executionId === undefined) return undefined;
    const entry = this._entries.get(toolCallId);
    if (!entry?.controller || entry.toolName !== toolName) return undefined;
    if (entry.executionId === undefined) entry.executionId = executionId;
    return entry.executionId === executionId ? entry : undefined;
  }

  // ──────────────── internal: execution lifecycle callbacks ────────────────

  private _onHumanInput(
    toolCallId: string,
    payload: unknown,
    executionId?: symbol,
  ): Promise<unknown> {
    return new Promise<unknown>((resolve, reject) => {
      // A discarded execution must not resurrect a status entry or park an
      // unanswerable request after its id has been reused.
      const entry = this._entries.get(toolCallId);
      if (!entry?.controller || entry.executionId !== executionId) {
        reject(new Error("Tool execution aborted"));
        return;
      }
      if (entry.argsChangedAfterHandover) {
        reject(
          new Error(
            "Tool call arguments changed while waiting for human input",
          ),
        );
        return;
      }
      const previous = this._humanInput.get(toolCallId);
      if (previous) {
        try {
          previous.reject(
            new Error("Human input request was superseded by a new request"),
          );
        } catch {
          // host rejection handler threw; ignore and proceed
        }
      }
      this._humanInput.set(toolCallId, {
        executionId: executionId!,
        resolve,
        reject,
      });
      this._setStatus(toolCallId, {
        type: "interrupt",
        payload: { type: "human", payload },
      });
    });
  }

  private _onExecutionStart(
    toolCallId: string,
    toolName: string,
    executionId: symbol | undefined,
  ): void {
    if (!this._captureExecution(toolCallId, toolName, executionId)) return;
    const entry = this._entries.get(toolCallId)!;
    if (entry.skipExecute) return;

    this._executing.add(executionId!);
    // execute can park human() before onExecutionStart; preserve this execution's interrupt.
    if (this._humanInput.get(toolCallId)?.executionId === executionId) return;
    this._setStatus(toolCallId, { type: "executing" });
  }

  private _onExecutionEnd(
    toolCallId: string,
    executionId: symbol | undefined,
    resultEnqueued = false,
  ): void {
    if (executionId === undefined || !this._executing.delete(executionId))
      return;

    const entry = this._entries.get(toolCallId);
    if (entry?.executionId === executionId) {
      // Keep the executing status until the enqueued result chunk is handled,
      // unless no result chunk will arrive (dropped execution or dead pipeline).
      if (this._pipelineDead || !resultEnqueued) this._deleteStatus(toolCallId);
      else entry.awaitingResult = true;
    }

    const pending: SettledResolver[] = [];
    this._settledResolvers.forEach(({ executionIds, resolve }) => {
      if ([...executionIds].some((id) => this._executing.has(id))) {
        pending.push({ executionIds, resolve });
        return;
      }
      try {
        resolve();
      } catch {
        // ignore — settled-resolver consumer threw
      }
    });
    this._settledResolvers.length = 0;
    this._settledResolvers.push(...pending);
  }

  private _handleResultChunk(chunk: {
    type: "result";
    result: ReadonlyJSONValue;
    isError: boolean;
    artifact?: ReadonlyJSONValue;
    modelContent?: readonly ToolModelContentPart[];
    meta: { toolCallId: string; toolName: string };
  }): void {
    const toolCallId = chunk.meta.toolCallId;
    const executionId = getToolExecutionId(chunk);
    const entry = this._entries.get(toolCallId);

    if (!entry || entry.executionId !== executionId) return;

    try {
      // The host already set the result (via the live snapshot's
      // `setResponse` path). Suppress the executor's redundant emit.
      if (entry?.hasResult) return;
      if (entry.skipExecute) return;

      this._invokeOnResult({
        type: "add-tool-result",
        toolCallId,
        toolName: chunk.meta.toolName,
        result: chunk.result,
        isError: chunk.isError,
        ...(chunk.artifact !== undefined && { artifact: chunk.artifact }),
        ...(chunk.modelContent !== undefined && {
          modelContent: chunk.modelContent,
        }),
      });
    } finally {
      if (entry.awaitingResult) {
        entry.awaitingResult = false;
        this._deleteStatus(toolCallId);
      }
    }
  }

  // ──────────────── internal: callback invocation (AF1/AF2) ────────────────

  private _invokeOnResult(command: AddToolResultCommand): void {
    try {
      this._callbacks.onResult(command);
    } catch (err) {
      console.error(
        "[ToolInvocationTracker] onResult callback threw; result dropped",
        err,
      );
    }
  }

  private _invokeOnStatusesChange(): void {
    try {
      this._callbacks.onStatusesChange(this._statuses);
    } catch (err) {
      console.error(
        "[ToolInvocationTracker] onStatusesChange callback threw; status change not propagated",
        err,
      );
    }
  }

  // ──────────────── internal: status map mutations ────────────────

  private _setStatus(toolCallId: string, status: ToolExecutionStatus): void {
    const next = new Map(this._statuses);
    next.set(toolCallId, status);
    this._statuses = next;
    this._invokeOnStatusesChange();
  }

  private _deleteStatus(toolCallId: string): void {
    if (!this._statuses.has(toolCallId)) return;
    const next = new Map(this._statuses);
    next.delete(toolCallId);
    this._statuses = next;
    this._invokeOnStatusesChange();
  }

  private _resolveSettledResolvers(): void {
    const resolvers = this._settledResolvers.splice(0);
    for (const { resolve } of resolvers) {
      try {
        resolve();
      } catch {
        // ignore — settled-resolver consumer threw
      }
    }
  }

  // ──────────────── internal: snapshot processing ────────────────

  private _warnProviderOwnedSkip(toolName: string, toolCallId: string): void {
    if (process.env.NODE_ENV === "production") return;
    if (this._getTools()?.[toolName]?.execute === undefined) return;
    console.warn(
      "[ToolInvocationTracker] the runtime reports this tool call as provider-owned, so the registered execute is skipped; the provider has to hand the call to the client for it to run (see EDGE_CASES.md A.9)",
      { toolCallId, toolName },
    );
  }

  private _resolveDeferredOwnership(
    entry: ToolCallEntry,
    content: ToolCallMessagePart,
  ): void {
    if (!entry.controller || !entry.ownershipDeferred || this._isRunning)
      return;
    if (content.result !== undefined) {
      entry.ownershipDeferred = false;
      return;
    }
    const ownership = this._isClientToolCall?.(content);
    if (ownership === false) return;
    // A failed run settles without the provider having said who owns the
    // call, so the question stays open for the run that resumes it (A.13).
    if (ownership === undefined && entry.runFailed) return;
    entry.ownershipDeferred = false;
    if (ownership === true) entry.clientOwned = true;
  }

  /**
   * An error cuts a run off before the provider has answered or gated the
   * calls it made, so those calls are not handed over. They wait until a run
   * takes their message up again and finishes by itself; an error that is
   * cleared or a different turn that runs leaves them waiting.
   */
  private _resolveRunFailed(
    entry: ToolCallEntry,
    runState: ReturnType<typeof getRunState>,
  ): void {
    if (!entry.controller) return;
    if (runState === "failed") {
      entry.runFailed = true;
      // The error status may arrive one snapshot after the settled one that
      // closed the args. A call whose `execute` has not begun can still be
      // stopped then, the way a discard stops it.
      if (entry.argsComplete && !entry.clientOwned && !entry.executeStarted)
        entry.skipExecute = true;
    } else if (runState === "running" && this._isRunning) {
      entry.runFailed = false;
    }
  }

  /**
   * Closing the args stream hands the call to the client executor, so it may
   * only happen once the provider can no longer speak about that call. The run
   * ending is the only universal signal for that, except when it ended in an
   * error; an adapter that reports the call as client-owned has said it
   * earlier, per call.
   */
  private _shouldCloseArgsStream({
    argsText,
    hasResult,
    clientOwned,
    ownershipDeferred,
    runFailed,
  }: {
    argsText: string;
    hasResult: boolean;
    clientOwned: boolean;
    ownershipDeferred: boolean;
    runFailed: boolean;
  }): boolean {
    if (hasResult) return true;
    if (!isArgsTextComplete(argsText)) return false;
    if (clientOwned) return true;
    return !this._isRunning && !ownershipDeferred && !runFailed;
  }

  /**
   * An args stream can only grow, so once the snapshot swaps a call's args
   * for different ones the open stream can no longer carry what the thread
   * shows. `execute` has seen nothing while the stream is open, so the call
   * is begun again from the snapshot's args at the moment it would be handed
   * over (A.2).
   */
  private _isReplacedAtHandover(
    entry: ToolCallEntry,
    content: ToolCallMessagePart,
  ): entry is ToolCallEntry & { controller: ToolCallStreamController } {
    if (!entry.controller || entry.argsComplete || entry.skipExecute)
      return false;
    if (
      entry.toolName === content.toolName &&
      (content.argsText.startsWith(entry.argsText) ||
        isEquivalentCompleteArgsText(entry.argsText, content.argsText))
    )
      return false;
    return this._shouldCloseArgsStream({
      argsText: content.argsText,
      hasResult: false,
      clientOwned: entry.clientOwned,
      ownershipDeferred: entry.ownershipDeferred,
      runFailed: entry.runFailed,
    });
  }

  private _startActiveEntry(
    toolCallId: string,
    toolName: string,
    skipExecute: boolean,
    discarded: boolean,
    clientOwned: boolean,
    ownershipDeferred: boolean,
    providerExecuted: boolean,
  ): ToolCallEntry {
    // Forwarding the mark lets the execution stream skip the call outright,
    // so no never-settling execution holds its part open.
    const toolCallController = this._controller.addToolCallPart({
      toolName,
      toolCallId,
      ...(providerExecuted && { providerExecuted: true }),
    });
    const entry: ToolCallEntry = {
      toolName,
      controller: toolCallController,
      argsText: "",
      hasResult: false,
      skipExecute,
      discarded,
      argsComplete: false,
      clientOwned,
      ownershipDeferred,
      runFailed: false,
    };
    this._entries.set(toolCallId, entry);
    return entry;
  }

  /**
   * Demote every active entry back to the restored phase. Used by the
   * pipeline-restart path so that, after a fresh pipeline is built, the
   * next observed snapshot does not re-fire `streamCall` for tool calls
   * that already fired pre-death. Args / hasResult tracking is preserved
   * so signature comparisons still work.
   */
  private _demoteEntriesToRestored(): void {
    for (const [toolCallId, entry] of this._entries) {
      if (!entry.controller) continue;
      if (!entry.argsComplete && !entry.hasResult) {
        // The call never reached the executor. A restored entry is promoted
        // only when its signature changes, and a call waiting on the run to
        // settle already holds its final args, so demoting it would strand it
        // unexecuted. Dropping it lets the next snapshot start it over; a call
        // whose turn was discarded is held by `_discardedToolCallIds`, not by
        // the entry, so starting over does not revive it.
        this._entries.delete(toolCallId);
        continue;
      }
      this._entries.set(toolCallId, {
        toolName: entry.toolName,
        argsText: entry.argsText,
        hasResult: entry.hasResult,
      });
    }
  }

  private _processArgsText(
    entry: ToolCallEntry,
    content: {
      toolCallId: string;
      toolName: string;
      argsText: string;
      result?: unknown;
    },
  ): void {
    if (!entry.controller) return;
    const hasResult = content.result !== undefined;

    if (content.argsText !== entry.argsText) {
      let shouldWriteArgsText = true;

      if (entry.argsComplete) {
        if (isEquivalentCompleteArgsText(entry.argsText, content.argsText)) {
          // A.3 — key reorder. Track new text, no re-fire needed.
          entry.argsText = content.argsText;
          shouldWriteArgsText = false;
        } else {
          // A.4 — args changed after first completion. Under the
          // "exactly once per toolCallId" contract we do not restart the
          // stream. The host's existing `streamCall` keeps its original
          // args view; the snapshot's new text is recorded for diffing
          // but not surfaced. Events API in a follow-up will expose this
          // to consumers that opt in.
          if (process.env.NODE_ENV !== "production") {
            console.warn(
              "[ToolInvocationTracker] argsText changed after first completion; not re-firing streamCall (see EDGE_CASES.md A.4)",
              {
                previous: entry.argsText,
                next: content.argsText,
                toolCallId: content.toolCallId,
              },
            );
          }
          entry.argsText = content.argsText;
          entry.argsChangedAfterHandover = true;
          shouldWriteArgsText = false;
          // The execution holds the args it started with. A human() answer
          // given while the UI shows the new args would authorize the old
          // ones, so a pending request is rejected instead (A.4).
          this._rejectHumanInput(
            content.toolCallId,
            new Error(
              "Tool call arguments changed while waiting for human input",
            ),
          );
        }
      } else if (!content.argsText.startsWith(entry.argsText)) {
        if (
          isArgsTextComplete(entry.argsText) &&
          isArgsTextComplete(content.argsText) &&
          isEquivalentCompleteArgsText(entry.argsText, content.argsText)
        ) {
          const shouldClose = this._shouldCloseArgsStream({
            argsText: content.argsText,
            hasResult,
            clientOwned: entry.clientOwned,
            ownershipDeferred: entry.ownershipDeferred,
            runFailed: entry.runFailed,
          });
          if (shouldClose) entry.controller.argsText.close();
          entry.argsText = content.argsText;
          entry.argsComplete = shouldClose;
          shouldWriteArgsText = false;
        } else {
          // A.2 — args regressed mid-stream. Under the "exactly once"
          // contract we do not restart. The controller keeps whatever
          // prefix we already streamed; subsequent prefix-respecting
          // updates can still flow against it. Snapshots that never
          // re-converge to a prefix will leave the controller's args
          // view stale relative to the snapshot. Events API in a
          // follow-up will expose this to consumers that opt in.
          if (process.env.NODE_ENV !== "production") {
            console.warn(
              "[ToolInvocationTracker] argsText regressed mid-stream; not restarting (see EDGE_CASES.md A.2)",
              {
                previous: entry.argsText,
                next: content.argsText,
                toolCallId: content.toolCallId,
              },
            );
          }
          shouldWriteArgsText = false;
        }
      }

      if (shouldWriteArgsText && entry.controller) {
        const delta = content.argsText.slice(entry.argsText.length);
        entry.controller.argsText.append(delta);
        const shouldClose = this._shouldCloseArgsStream({
          argsText: content.argsText,
          hasResult,
          clientOwned: entry.clientOwned,
          ownershipDeferred: entry.ownershipDeferred,
          runFailed: entry.runFailed,
        });
        if (shouldClose) entry.controller.argsText.close();
        entry.argsText = content.argsText;
        entry.argsComplete = shouldClose;
      }
    }

    if (!entry.argsComplete && entry.controller) {
      // ToolExecutionStream parses the streamed prefix on close, so the close
      // gates on the streamed content; a divergent snapshot (A.2) can be
      // complete while the controller still holds an incomplete stale prefix.
      // A stale prefix that is complete stays open as well: closing it would
      // run `execute` on args the snapshot has since replaced.
      const wouldExecuteStaleArgs =
        !hasResult &&
        !entry.skipExecute &&
        (content.argsText !== entry.argsText ||
          content.toolName !== entry.toolName);
      const shouldClose =
        !wouldExecuteStaleArgs &&
        this._shouldCloseArgsStream({
          argsText: entry.argsText,
          hasResult,
          clientOwned: entry.clientOwned,
          ownershipDeferred: entry.ownershipDeferred,
          runFailed: entry.runFailed,
        });
      if (shouldClose) {
        entry.controller.argsText.close();
        entry.argsComplete = true;
      }
    }
  }

  private _processMessages(
    messages: readonly ThreadMessage[],
    discardedToolCallIds?: ReadonlySet<string>,
  ): void {
    const isRestore = this._pendingRestore;
    const restoredToolCallIds = new Set<string>();

    for (const toolCall of walkToolCallTree(messages)) {
      const content = toolCall.part;
      const existing = this._entries.get(content.toolCallId);
      // Every part of this snapshot under a restored id is history (C.7).
      const isRestoredCall =
        this._pendingRestoreToolCallIds.delete(content.toolCallId) ||
        restoredToolCallIds.has(content.toolCallId);

      if (isRestore || isRestoredCall) {
        // Don't overwrite an already-active entry (e.g. live tool-call
        // observed before this restore snapshot landed). Restore can
        // only seed entries the runtime has never seen.
        if (!existing?.controller) {
          if (existing && restoredToolCallIds.has(content.toolCallId)) {
            // Stored history may reuse an id. One entry represents every
            // part of this snapshot under that id, so a later part extends
            // the entry rather than replacing it (C.7).
            if (content.argsText !== existing.argsText)
              (existing.otherArgsTexts ??= new Set()).add(content.argsText);
            existing.hasResult ||= hasFinalResult(content);
          } else {
            restoredToolCallIds.add(content.toolCallId);
            this._entries.set(content.toolCallId, {
              toolName: content.toolName,
              argsText: content.argsText,
              hasResult: hasFinalResult(content),
            });
          }
        }
        continue;
      }

      // Live snapshot.
      let entry = existing;
      const wasDiscarded = this._discardedToolCallIds.has(content.toolCallId);

      // A discarded id is remembered only until the call is answered, which
      // bounds the set to the open calls of a discarded turn.
      if (hasFinalResult(content))
        this._discardedToolCallIds.delete(content.toolCallId);

      if (entry && !entry.controller) {
        // A restored entry with a final result remains historical.
        if (entry.hasResult) continue;
        const argsChanged =
          content.argsText !== entry.argsText &&
          !entry.otherArgsTexts?.has(content.argsText) &&
          ![entry.argsText, ...(entry.otherArgsTexts ?? [])].some(
            (argsText) =>
              isArgsTextComplete(argsText) &&
              isArgsTextComplete(content.argsText) &&
              isEquivalentCompleteArgsText(argsText, content.argsText),
          );
        if (!argsChanged && !hasFinalResult(content)) continue;
        this._entries.delete(content.toolCallId);
        entry = undefined;
      }

      if (!entry) {
        const discarded =
          wasDiscarded ||
          discardedToolCallIds?.has(content.toolCallId) === true;
        if (discarded && !hasFinalResult(content))
          this._discardedToolCallIds.add(content.toolCallId);
        const ownership = this._isClientToolCall?.(content);
        const providerOwned =
          content.result === undefined &&
          ownership === false &&
          this._isRunning;
        if (providerOwned)
          this._warnProviderOwnedSkip(content.toolName, content.toolCallId);
        entry = this._startActiveEntry(
          content.toolCallId,
          content.toolName,
          content.result !== undefined || providerOwned || discarded,
          discarded,
          ownership === true,
          ownership === undefined || (!this._isRunning && ownership === false),
          content.providerExecuted === true,
        );
      }

      if (content.result !== undefined) entry.skipExecute = true;

      if (content.approval !== undefined) entry.skipExecute = true;

      // A backend-owned call is never handed to the frontend tool, whatever
      // the ownership predicate says (EDGE_CASES.md A.9).
      if (content.providerExecuted === true) entry.skipExecute = true;

      this._resolveRunFailed(entry, getRunState(toolCall));

      this._resolveDeferredOwnership(entry, content);

      if (this._isReplacedAtHandover(entry, content)) {
        // The part being left behind is never closed, which is what keeps
        // its args away from `execute`. Its streamCall may have a human()
        // request outstanding; that request was about the old args, so it
        // is rejected the same way as in A.4.
        this._rejectHumanInput(
          content.toolCallId,
          new Error(
            "Tool call arguments changed while waiting for human input",
          ),
        );
        entry = this._startActiveEntry(
          content.toolCallId,
          content.toolName,
          false,
          false,
          entry.clientOwned,
          entry.ownershipDeferred,
          false,
        );
      }

      this._processArgsText(entry, content);

      if (content.result !== undefined && !entry.hasResult) {
        // `entry` is in active phase from this point — either just
        // created by `_startActiveEntry`, or pre-existing with a live
        // controller. Narrow once instead of asserting at every use.
        const { controller: activeController } = entry;
        if (!activeController) continue;
        entry.argsComplete = true;
        activeController.setResponse(
          new ToolResponse({
            result: content.result as ReadonlyJSONValue,
            artifact: content.artifact as ReadonlyJSONValue | undefined,
            isError: content.isError,
            isPreliminary: content.isPreliminary,
            ...(content.modelContent !== undefined
              ? { modelContent: content.modelContent }
              : {}),
          }),
        );
        if (hasFinalResult(content)) {
          entry.hasResult = true;
          activeController.close();
        }
      }
    }
  }
}

export namespace ToolInvocationTracker {
  export type ExecutionStatus = ToolExecutionStatus;

  export type Snapshot = {
    readonly messages: readonly ThreadMessage[];
    /** Whether the producing runtime is currently streaming new output. */
    readonly isRunning: boolean;
    /**
     * Whether the producing runtime is still loading historical state.
     * When `true`, every snapshot is treated as historical (no `streamCall` /
     * `execute` fires). When `false`, processing resumes as live.
     */
    readonly isLoading?: boolean;
    readonly discardedToolCallIds?: ReadonlySet<string>;
  };

  export type Callbacks = {
    /**
     * Invoked when a client-side `execute()` returns a result and the runtime
     * needs to feed it back into the conversation.
     */
    onResult: (command: AddToolResultCommand) => void;
    /**
     * Invoked whenever the per-tool-call status map changes (executing /
     * interrupt / cleared). The callback receives a fresh map; mutating the
     * argument is not supported.
     */
    onStatusesChange: (
      statuses: ReadonlyMap<string, ToolExecutionStatus>,
    ) => void;
  };
}
