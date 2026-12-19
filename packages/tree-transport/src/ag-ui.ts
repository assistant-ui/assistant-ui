import { HttpAgent } from "@ag-ui/client";
import type { BaseEvent, RunAgentInput } from "@ag-ui/core";
import { Observable } from "rxjs";
import type { StatepatchOp } from "unist-util-statepatch";
import { callKey, setResult, ThreadBuilder } from "./builder.ts";
import {
  jsonPatchToStatepatch,
  statepatchToJsonPatch,
  type JsonPatchOp,
} from "./json-patch.ts";
import {
  emptyThread,
  type CallNode,
  type MessageNode,
  type PartNode,
  type ReasoningNode,
  type TextNode,
  type ThreadNode,
} from "./nodes.ts";
import {
  applyFrame,
  decodeFrames,
  TreeRun,
  type TreeRunOptions,
  type TreeRunStore,
} from "./wire.ts";

export { jsonPatchToStatepatch, statepatchToJsonPatch, type JsonPatchOp };

/** AG-UI events as this file reads and writes them: the type, and the fields by name. */
type Event = BaseEvent & Record<string, any>;
type Prose = TextNode | ReasoningNode;

const event = (type: string, fields: Record<string, unknown>): Event =>
  ({ type, ...fields }) as Event;

/** Builds a run's tree from AG-UI events, one at a time. */
export class AgUiTreeBuilder {
  private readonly builder: ThreadBuilder;

  constructor(input?: Pick<RunAgentInput, "threadId" | "runId" | "state">) {
    this.builder = new ThreadBuilder(
      emptyThread({
        ...(input?.threadId !== undefined && { threadId: input.threadId }),
        ...(input?.runId !== undefined && { runId: input.runId }),
        ...(input?.state !== undefined && { state: input.state }),
      }),
    );
  }

  get tree(): ThreadNode {
    return this.builder.thread;
  }

  push(e: Event): ThreadNode {
    const b = this.builder;
    const message = (id?: string) =>
      b.ensureMessage(() => id ?? `${b.thread.runId ?? "run"}:assistant`);
    const prose = (kind: Prose["type"], id: string, delta = "") => {
      const key = `${kind}:${id}`;
      if (b.part(key) === undefined) {
        message(id);
        b.addPart({ type: kind, value: delta, id, state: "streaming" }, key);
      } else if (delta !== "")
        b.updatePart<Prose>(key, (p) => ({ ...p, value: p.value + delta }));
    };
    const endProse = (kind: Prose["type"], id: string) =>
      b.updatePart<Prose>(`${kind}:${id}`, (p) => ({ ...p, state: "done" }));
    const call = (id: string, change: (c: CallNode) => CallNode) =>
      b.updatePart<CallNode>(callKey(id), change);
    const startCall = (id: string, name: string, parent?: string) => {
      if (b.part(callKey(id)) !== undefined) return;
      message(parent);
      b.addPart(
        {
          type: "call",
          id,
          tool: name,
          input: "",
          state: "input-streaming",
          children: [],
        },
        callKey(id),
      );
    };
    switch (e.type) {
      case "RUN_STARTED":
        b.setThread({
          threadId: e["threadId"],
          runId: e["runId"],
          status: "running",
        });
        break;
      case "TEXT_MESSAGE_START":
        if (e["role"] === undefined || e["role"] === "assistant")
          prose("text", e["messageId"]);
        break;
      case "TEXT_MESSAGE_CONTENT":
      case "TEXT_MESSAGE_CHUNK":
        if (e["messageId"] !== undefined)
          prose("text", e["messageId"], e["delta"] ?? "");
        break;
      case "TEXT_MESSAGE_END":
        endProse("text", e["messageId"]);
        break;
      case "REASONING_MESSAGE_START":
        prose("reasoning", e["messageId"]);
        break;
      case "REASONING_MESSAGE_CONTENT":
      case "REASONING_MESSAGE_CHUNK":
        if (e["messageId"] !== undefined)
          prose("reasoning", e["messageId"], e["delta"] ?? "");
        break;
      case "REASONING_MESSAGE_END":
        endProse("reasoning", e["messageId"]);
        break;
      case "TOOL_CALL_START":
        startCall(e["toolCallId"], e["toolCallName"], e["parentMessageId"]);
        break;
      case "TOOL_CALL_CHUNK":
        if (e["toolCallId"] === undefined) break;
        startCall(
          e["toolCallId"],
          e["toolCallName"] ?? "",
          e["parentMessageId"],
        );
        if (e["delta"])
          call(e["toolCallId"], (c) => ({ ...c, input: c.input + e["delta"] }));
        break;
      case "TOOL_CALL_ARGS":
        call(e["toolCallId"], (c) => ({ ...c, input: c.input + e["delta"] }));
        break;
      case "TOOL_CALL_END":
        call(e["toolCallId"], (c) =>
          c.state === "input-streaming"
            ? { ...c, state: "input-available" }
            : c,
        );
        break;
      case "TOOL_CALL_RESULT":
        call(e["toolCallId"], (c) =>
          setResult(
            { ...c, state: c.state },
            { type: "result", id: e["messageId"], value: e["content"] },
            "output-available",
          ),
        );
        break;
      case "STEP_STARTED":
        message();
        b.addPart({
          type: "step",
          ...(e["stepName"] !== undefined && { name: e["stepName"] }),
        });
        break;
      case "STATE_SNAPSHOT":
        b.setThread({ state: e["snapshot"] });
        break;
      case "STATE_DELTA":
        b.setThread({
          state: jsonPatchToStatepatch(
            b.thread.state,
            e["delta"] as JsonPatchOp[],
          ).doc,
        });
        break;
      case "RUN_FINISHED":
        b.setThread({ status: "done" });
        break;
      case "RUN_ERROR":
        b.setThread({ status: "error", error: e["message"] });
        break;
      default:
        // MESSAGES_SNAPSHOT, ACTIVITY_*, SUBAGENT_*, CUSTOM, RAW and STEP_FINISHED have no node yet.
        break;
    }
    return b.thread;
  }
}

export interface AgUiTreeStreamOptions extends TreeRunOptions {
  events: AsyncIterable<BaseEvent> | ReadableStream<BaseEvent>;
  /** The run's input: its thread, run and the state STATE_DELTA patches. */
  input?: Pick<RunAgentInput, "threadId" | "runId" | "state">;
  store?: TreeRunStore;
  id?: string;
}

/** Turns an AG-UI event stream into a tree run: the server half. */
export function agUiToTreeRun({
  events,
  input,
  store,
  id,
  ...options
}: AgUiTreeStreamOptions): TreeRun {
  const builder = new AgUiTreeBuilder(input);
  const run = new TreeRun(builder.tree, options);
  if (store !== undefined && id !== undefined) store.set(id, run);
  void (async () => {
    try {
      const iterable =
        events instanceof ReadableStream ? iterate(events) : events;
      for await (const e of iterable) run.update(builder.push(e as Event));
      if (builder.tree.status === "running")
        run.update(builder.push(event("RUN_FINISHED", {})));
    } catch (error) {
      run.update(
        builder.push(
          event("RUN_ERROR", {
            message: error instanceof Error ? error.message : String(error),
          }),
        ),
      );
    } finally {
      run.end();
    }
  })();
  return run;
}

async function* iterate<T>(stream: ReadableStream<T>) {
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    yield value;
  }
}

/** The route helper: an AG-UI agent's events, answered as the tree stream. */
export function createAgUiTreeStreamResponse(
  options: AgUiTreeStreamOptions & { init?: ResponseInit },
): Response {
  return agUiToTreeRun(options).response(options.init);
}

/** Turns tree changes into AG-UI events, so an AG-UI client sees an ordinary run. */
export class AgUiEventEmitter {
  private readonly steps: string[] = [];

  emit(
    prev: ThreadNode | undefined,
    next: ThreadNode,
    ops: readonly StatepatchOp[],
  ): Event[] {
    const out: Event[] = [];
    if (prev !== undefined && prev.state !== next.state) {
      const stateOps = ops.flatMap((op) =>
        op.op !== "mount" && op.path[0] === "state" && op.path.length > 1
          ? [{ ...op, path: op.path.slice(1) }]
          : [],
      );
      const whole = ops.some(
        (op) =>
          op.op === "mount" || (op.path[0] === "state" && op.path.length === 1),
      );
      if (whole || prev.state === undefined)
        out.push(event("STATE_SNAPSHOT", { snapshot: next.state }));
      else
        out.push(
          event("STATE_DELTA", {
            delta: statepatchToJsonPatch(prev.state, stateOps).patch,
          }),
        );
    }
    for (const message of next.children) {
      if (message.role !== "assistant") continue;
      const before = prev?.children.find((m) => m.id === message.id);
      if (before === message) continue;
      message.children.forEach((part, i) => {
        const was = before?.children[i];
        if (was !== part)
          this.part(
            message,
            i,
            part,
            was?.type === part.type ? was : undefined,
            out,
          );
      });
    }
    if (prev?.status !== next.status && next.status !== "running") {
      for (const stepName of this.steps.splice(0))
        out.push(event("STEP_FINISHED", { stepName }));
      if (next.status === "error")
        out.push(event("RUN_ERROR", { message: next.error ?? "error" }));
      else
        out.push(
          event("RUN_FINISHED", { threadId: next.threadId, runId: next.runId }),
        );
    }
    return out;
  }

  private part(
    message: MessageNode,
    index: number,
    part: PartNode,
    was: PartNode | undefined,
    out: Event[],
  ) {
    switch (part.type) {
      case "text":
      case "reasoning": {
        const before = was as Prose | undefined;
        const messageId = part.id ?? `${message.id}:${index}`;
        const text = part.type === "text";
        if (!before) {
          if (!text) out.push(event("REASONING_START", { messageId }));
          out.push(
            text
              ? event("TEXT_MESSAGE_START", { messageId, role: "assistant" })
              : event("REASONING_MESSAGE_START", {
                  messageId,
                  role: "reasoning",
                }),
          );
        }
        const from = before?.value.length ?? 0;
        if (part.value.length > from)
          out.push(
            event(text ? "TEXT_MESSAGE_CONTENT" : "REASONING_MESSAGE_CONTENT", {
              messageId,
              delta: part.value.slice(from),
            }),
          );
        if (part.state === "done" && before?.state !== "done") {
          out.push(
            event(text ? "TEXT_MESSAGE_END" : "REASONING_MESSAGE_END", {
              messageId,
            }),
          );
          if (!text) out.push(event("REASONING_END", { messageId }));
        }
        return;
      }
      case "step": {
        if (was) return;
        const stepName = part.name ?? `step-${index}`;
        const open = this.steps.pop();
        if (open !== undefined)
          out.push(event("STEP_FINISHED", { stepName: open }));
        out.push(event("STEP_STARTED", { stepName }));
        this.steps.push(stepName);
        return;
      }
      case "call": {
        const before = was as CallNode | undefined;
        if (!before) {
          let parentMessageId = message.id;
          for (let j = index - 1; j >= 0; j--) {
            const p = message.children[j]!;
            if (p.type === "text") {
              parentMessageId = p.id ?? `${message.id}:${j}`;
              break;
            }
          }
          out.push(
            event("TOOL_CALL_START", {
              toolCallId: part.id,
              toolCallName: part.tool,
              parentMessageId,
            }),
          );
        }
        const from = before?.input.length ?? 0;
        if (part.input.length > from)
          out.push(
            event("TOOL_CALL_ARGS", {
              toolCallId: part.id,
              delta: part.input.slice(from),
            }),
          );
        if (
          part.state !== "input-streaming" &&
          (before === undefined || before.state === "input-streaming")
        )
          out.push(event("TOOL_CALL_END", { toolCallId: part.id }));
        const result = part.children[0];
        if (result && result !== before?.children[0]) {
          const value = result.error ?? result.value;
          out.push(
            event("TOOL_CALL_RESULT", {
              messageId: result.id ?? `${part.id}:result`,
              toolCallId: part.id,
              content:
                typeof value === "string"
                  ? value
                  : JSON.stringify(value ?? null),
              role: "tool",
            }),
          );
        }
        return;
      }
      default:
        // Sources, files and data have no AG-UI event; a CUSTOM event could carry them.
        return;
    }
  }
}

/**
 * An AG-UI agent that reads the tree stream: a drop-in for `HttpAgent`
 * (`useAgUiRuntime({ agent: new TreeAgent({ url }) })`). It posts the same
 * RunAgentInput and gives the client the AG-UI events the tree's changes
 * amount to.
 */
export class TreeAgent extends HttpAgent {
  override run(input: RunAgentInput): ReturnType<HttpAgent["run"]> {
    // rxjs is a peer; its Observable is the one @ag-ui/client pipes, whatever copy the types name.
    return new Observable<BaseEvent>((subscriber) => {
      void (async () => {
        const response = await this.fetch(this.url, this.requestInit(input));
        if (!response.ok || !response.body)
          throw new Error(`tree-transport: HTTP ${response.status}`);
        subscriber.next(
          event("RUN_STARTED", {
            threadId: input.threadId,
            runId: input.runId,
          }),
        );
        const emitter = new AgUiEventEmitter();
        const reader = decodeFrames(response.body).getReader();
        let tree: ThreadNode | undefined;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          // The client already holds what the mount shows (its input): emit only the changes after it.
          const first = tree === undefined;
          const prev = tree ?? applyFrame(undefined, value.slice(0, 1));
          tree = applyFrame(tree, value);
          for (const e of emitter.emit(
            prev,
            tree,
            first ? value.slice(1) : value,
          ))
            subscriber.next(e);
        }
        if (tree?.status === "running")
          throw new Error(
            "tree-transport: the stream ended before the run did",
          );
        subscriber.complete();
      })().catch((error: unknown) => subscriber.error(error));
    }) as unknown as ReturnType<HttpAgent["run"]>;
  }
}

/**
 * An AI SDK run as AG-UI events (text, reasoning, tool calls, steps), for an
 * AG-UI endpoint served by an AI SDK agent, and for comparing the two wires
 * on the same run.
 */
export function fromUIMessageChunks(
  chunks: ReadableStream<import("ai").UIMessageChunk>,
  { threadId, runId }: { threadId: string; runId: string },
): ReadableStream<BaseEvent> {
  let lastText: string | undefined;
  let step = 0;
  const started = new Set<string>();
  return chunks.pipeThrough(
    new TransformStream<import("ai").UIMessageChunk, BaseEvent>({
      start(controller) {
        controller.enqueue(event("RUN_STARTED", { threadId, runId }));
      },
      transform(c, controller) {
        const out = (type: string, fields: Record<string, unknown>) =>
          controller.enqueue(event(type, fields));
        switch (c.type) {
          case "text-start":
            lastText = c.id;
            out("TEXT_MESSAGE_START", { messageId: c.id, role: "assistant" });
            break;
          case "text-delta":
            if (c.delta)
              out("TEXT_MESSAGE_CONTENT", { messageId: c.id, delta: c.delta });
            break;
          case "text-end":
            out("TEXT_MESSAGE_END", { messageId: c.id });
            break;
          case "reasoning-start":
            out("REASONING_START", { messageId: c.id });
            out("REASONING_MESSAGE_START", {
              messageId: c.id,
              role: "reasoning",
            });
            break;
          case "reasoning-delta":
            if (c.delta)
              out("REASONING_MESSAGE_CONTENT", {
                messageId: c.id,
                delta: c.delta,
              });
            break;
          case "reasoning-end":
            out("REASONING_MESSAGE_END", { messageId: c.id });
            out("REASONING_END", { messageId: c.id });
            break;
          case "tool-input-start":
            started.add(c.toolCallId);
            out("TOOL_CALL_START", {
              toolCallId: c.toolCallId,
              toolCallName: c.toolName,
              ...(lastText !== undefined && { parentMessageId: lastText }),
            });
            break;
          case "tool-input-delta":
            out("TOOL_CALL_ARGS", {
              toolCallId: c.toolCallId,
              delta: c.inputTextDelta,
            });
            break;
          case "tool-input-available":
            if (!started.has(c.toolCallId)) {
              out("TOOL_CALL_START", {
                toolCallId: c.toolCallId,
                toolCallName: c.toolName,
                ...(lastText !== undefined && { parentMessageId: lastText }),
              });
              out("TOOL_CALL_ARGS", {
                toolCallId: c.toolCallId,
                delta: JSON.stringify(c.input),
              });
            }
            out("TOOL_CALL_END", { toolCallId: c.toolCallId });
            break;
          case "tool-output-available":
            out("TOOL_CALL_RESULT", {
              messageId: `${c.toolCallId}:result`,
              toolCallId: c.toolCallId,
              content: JSON.stringify(c.output),
              role: "tool",
            });
            break;
          case "start-step":
            out("STEP_STARTED", { stepName: `step-${++step}` });
            break;
          case "finish-step":
            out("STEP_FINISHED", { stepName: `step-${step}` });
            break;
          case "error":
            out("RUN_ERROR", { message: c.errorText });
            break;
          case "finish":
            out("RUN_FINISHED", { threadId, runId });
            break;
        }
      },
    }),
  );
}
