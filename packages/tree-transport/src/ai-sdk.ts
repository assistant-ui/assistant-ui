import {
  HttpChatTransport,
  type ChatTransport,
  type UIMessage,
  type UIMessageChunk,
} from "ai";
import { callKey, setResult, ThreadBuilder } from "./builder.ts";
import {
  emptyThread,
  type CallNode,
  type DataNode,
  type MessageNode,
  type PartNode,
  type ReasoningNode,
  type TextNode,
  type ThreadNode,
} from "./nodes.ts";
import { fromUIMessage } from "./ui-message.ts";
import {
  applyFrame,
  decodeFrames,
  TreeRun,
  type TreeRunOptions,
  type TreeRunStore,
} from "./wire.ts";

export {
  fromUIMessage,
  fromUIMessages,
  toUIMessage,
  toUIMessages,
} from "./ui-message.ts";

type Chunk = UIMessageChunk;
type Prose = TextNode | ReasoningNode;

let generated = 0;
const nextId = () =>
  `msg-${Date.now().toString(36)}-${(generated++).toString(36)}`;

/** Builds a run's tree from the AI SDK's UI message chunks, one chunk at a time. */
export class UIMessageTreeBuilder {
  private readonly builder: ThreadBuilder;

  /** `continued`: the assistant message the run may continue (the request's last message, when it is the assistant's). */
  constructor(options: { continued?: MessageNode; threadId?: string } = {}) {
    const thread = emptyThread(
      options.threadId === undefined ? {} : { threadId: options.threadId },
    );
    if (options.continued) thread.children.push(options.continued);
    this.builder = new ThreadBuilder(thread);
  }

  get tree(): ThreadNode {
    return this.builder.thread;
  }

  push(chunk: Chunk): ThreadNode {
    const b = this.builder;
    const message = () => b.ensureMessage(nextId);
    const prose = (kind: Prose["type"], id: string) => `${kind}:${id}`;
    const call = (id: string, change: (call: CallNode) => CallNode) =>
      b.updatePart<CallNode>(callKey(id), change);
    switch (chunk.type) {
      case "start":
        b.startMessage(
          chunk.messageId ?? b.message?.id ?? nextId(),
          "assistant",
          chunk.messageMetadata,
        );
        break;
      case "message-metadata": {
        const m = message();
        b.setMessage({
          ...m,
          metadata: mergeMetadata(m.metadata, chunk.messageMetadata),
        });
        break;
      }
      case "start-step":
        message();
        b.addPart({ type: "step" });
        break;
      case "reset-step":
        b.resetStep();
        break;
      case "text-start":
      case "reasoning-start": {
        message();
        const kind = chunk.type === "text-start" ? "text" : "reasoning";
        b.addPart(
          {
            type: kind,
            value: "",
            id: chunk.id,
            state: "streaming",
            ...(chunk.providerMetadata && {
              providerMetadata: chunk.providerMetadata,
            }),
          },
          prose(kind, chunk.id),
        );
        break;
      }
      case "text-delta":
      case "reasoning-delta": {
        const kind = chunk.type === "text-delta" ? "text" : "reasoning";
        b.updatePart<Prose>(prose(kind, chunk.id), (p) => ({
          ...p,
          value: p.value + chunk.delta,
        }));
        break;
      }
      case "text-end":
      case "reasoning-end": {
        const kind = chunk.type === "text-end" ? "text" : "reasoning";
        b.updatePart<Prose>(prose(kind, chunk.id), (p) => ({
          ...p,
          state: "done",
          ...(chunk.providerMetadata && {
            providerMetadata: chunk.providerMetadata,
          }),
        }));
        break;
      }
      case "tool-input-start":
        message();
        b.addPart(
          {
            type: "call",
            id: chunk.toolCallId,
            tool: chunk.toolName,
            input: "",
            state: "input-streaming",
            ...(chunk.dynamic && { dynamic: true as const }),
            ...(chunk.providerExecuted && { providerExecuted: true as const }),
            ...(chunk.title !== undefined && { title: chunk.title }),
            children: [],
          },
          callKey(chunk.toolCallId),
        );
        break;
      case "tool-input-delta":
        call(chunk.toolCallId, (c) => ({
          ...c,
          input: c.input + chunk.inputTextDelta,
        }));
        break;
      case "tool-input-available":
      case "tool-input-error": {
        const input = JSON.stringify(chunk.input ?? null);
        const state =
          chunk.type === "tool-input-available"
            ? "input-available"
            : "output-error";
        const done = (c: CallNode): CallNode => {
          const next: CallNode = {
            ...c,
            input: c.input === "" ? input : c.input,
            state,
            ...(chunk.providerMetadata && {
              providerMetadata: chunk.providerMetadata,
            }),
          };
          return chunk.type === "tool-input-error"
            ? setResult(next, { type: "result", error: chunk.errorText }, state)
            : next;
        };
        if (!call(chunk.toolCallId, done)) {
          message();
          b.addPart(
            done({
              type: "call",
              id: chunk.toolCallId,
              tool: chunk.toolName,
              input: "",
              state,
              ...(chunk.dynamic && { dynamic: true as const }),
              ...(chunk.providerExecuted && {
                providerExecuted: true as const,
              }),
              ...(chunk.title !== undefined && { title: chunk.title }),
              children: [],
            }),
            callKey(chunk.toolCallId),
          );
        }
        break;
      }
      case "tool-approval-request":
        call(chunk.toolCallId, (c) => ({
          ...c,
          state: "approval-requested",
          approval: { id: chunk.approvalId },
        }));
        break;
      case "tool-approval-response": {
        const m = b.message;
        const target = m?.children.find(
          (p): p is CallNode =>
            p.type === "call" && p.approval?.id === chunk.approvalId,
        );
        if (target)
          call(target.id, (c) => ({
            ...c,
            state: "approval-responded",
            approval: {
              id: chunk.approvalId,
              approved: chunk.approved,
              ...(chunk.reason !== undefined && { reason: chunk.reason }),
            },
          }));
        break;
      }
      case "tool-output-available":
        call(chunk.toolCallId, (c) =>
          setResult(
            c,
            {
              type: "result",
              value: chunk.output,
              ...(chunk.preliminary && { preliminary: true as const }),
            },
            "output-available",
          ),
        );
        break;
      case "tool-output-error":
        call(chunk.toolCallId, (c) =>
          setResult(
            c,
            { type: "result", error: chunk.errorText },
            "output-error",
          ),
        );
        break;
      case "tool-output-denied":
        call(chunk.toolCallId, (c) => ({ ...c, state: "output-denied" }));
        break;
      case "source-url":
        message();
        b.addPart({
          type: "source",
          sourceType: "url",
          id: chunk.sourceId,
          url: chunk.url,
          ...(chunk.title !== undefined && { title: chunk.title }),
        });
        break;
      case "source-document":
        message();
        b.addPart({
          type: "source",
          sourceType: "document",
          id: chunk.sourceId,
          title: chunk.title,
          mediaType: chunk.mediaType,
          ...(chunk.filename !== undefined && { filename: chunk.filename }),
        });
        break;
      case "file":
      case "reasoning-file":
        message();
        b.addPart({
          type: "file",
          url: chunk.url,
          mediaType: chunk.mediaType,
          ...(chunk.type === "reasoning-file" && { reasoning: true as const }),
        });
        break;
      case "error":
        b.setThread({ status: "error", error: chunk.errorText });
        break;
      case "abort":
        b.setThread({ status: "aborted" });
        break;
      case "finish":
        b.setThread({
          status: "done",
          ...(chunk.finishReason !== undefined && {
            finishReason: chunk.finishReason,
          }),
        });
        if (chunk.messageMetadata !== undefined && b.message)
          b.setMessage({
            ...b.message,
            metadata: mergeMetadata(b.message.metadata, chunk.messageMetadata),
          });
        break;
      case "finish-step":
      case "custom":
      case "steering-message":
        break;
      default: {
        const data = chunk as {
          type: `data-${string}`;
          id?: string;
          data: unknown;
          transient?: boolean;
        };
        if (!data.type.startsWith("data-") || data.transient) break;
        const name = data.type.slice(5);
        const key =
          data.id === undefined ? undefined : `data:${name}:${data.id}`;
        const node: DataNode = {
          type: "data",
          name,
          value: data.data,
          ...(data.id !== undefined && { id: data.id }),
        };
        if (key === undefined || !b.updatePart<PartNode>(key, () => node)) {
          message();
          b.addPart(node, key);
        }
      }
    }
    return b.thread;
  }
}

const mergeMetadata = (a: unknown, b: unknown): unknown =>
  typeof a === "object" && a !== null && typeof b === "object" && b !== null
    ? { ...a, ...b }
    : b;

export interface TreeStreamOptions extends TreeRunOptions {
  /** The UI message stream of the run: `toUIMessageStream(...)` or `result.toUIMessageStream()`. */
  stream: ReadableStream<Chunk>;
  /** The request's messages; when the last is the assistant's, the run may continue it. */
  originalMessages?: readonly UIMessage[];
  /** Keeps the run by this id, so `store.resume(id)` can answer a client that reconnects. */
  store?: TreeRunStore;
  id?: string;
}

/** Turns a UI message stream into a tree run: the server half of the transport. */
export function toTreeRun({
  stream,
  originalMessages,
  store,
  id,
  ...options
}: TreeStreamOptions): TreeRun {
  const last = originalMessages?.[originalMessages.length - 1];
  const builder = new UIMessageTreeBuilder({
    ...(last?.role === "assistant" && { continued: fromUIMessage(last) }),
    ...(id !== undefined && { threadId: id }),
  });
  const run = new TreeRun(builder.tree, options);
  if (store !== undefined && id !== undefined) store.set(id, run);
  void (async () => {
    const reader = stream.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        run.update(builder.push(value));
      }
      if (builder.tree.status === "running")
        run.update(builder.push({ type: "finish" }));
    } catch (error) {
      run.update(
        builder.push({
          type: "error",
          errorText: error instanceof Error ? error.message : String(error),
        }),
      );
    } finally {
      run.end();
    }
  })();
  return run;
}

/** The route helper: like `createUIMessageStreamResponse`, but the body is the tree as statepatch. */
export function createTreeStreamResponse(
  options: TreeStreamOptions & { init?: ResponseInit },
): Response {
  return toTreeRun(options).response(options.init);
}

/**
 * Turns tree changes into the UI message chunks `useChat` reads. Works on
 * whole trees, not operations, so it gives the same chunks however the
 * operations were split into frames.
 */
export class UIMessageChunkEmitter {
  private readonly started = new Set<string>();
  private stepOpen = false;

  emit(prev: ThreadNode | undefined, next: ThreadNode): Chunk[] {
    const out: Chunk[] = [];
    for (const message of next.children) {
      if (message.role !== "assistant") continue;
      const before = prev?.children.find((m) => m.id === message.id);
      if (!this.started.has(message.id)) {
        this.started.add(message.id);
        out.push({
          type: "start",
          messageId: message.id,
          ...(message.metadata !== undefined && {
            messageMetadata: message.metadata,
          }),
        });
      } else if (before !== undefined && before.metadata !== message.metadata) {
        out.push({
          type: "message-metadata",
          messageMetadata: message.metadata,
        });
      }
      if (before === message) continue;
      if (before && before.children.length > message.children.length)
        out.push({ type: "reset-step" });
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
      if (this.stepOpen) out.push({ type: "finish-step" });
      this.stepOpen = false;
      if (next.status === "done")
        out.push({
          type: "finish",
          ...(next.finishReason !== undefined && {
            finishReason: next.finishReason as never,
          }),
        });
      else if (next.status === "error")
        out.push({ type: "error", errorText: next.error ?? "error" });
      else out.push({ type: "abort" });
    }
    return out;
  }

  private part(
    message: MessageNode,
    index: number,
    part: PartNode,
    was: PartNode | undefined,
    out: Chunk[],
  ): void {
    switch (part.type) {
      case "text":
      case "reasoning": {
        const before = was as Prose | undefined;
        const id = part.id ?? `${message.id}:${index}`;
        const kind = part.type;
        if (!before)
          out.push({
            type: `${kind}-start`,
            id,
            ...(part.providerMetadata !== undefined && {
              providerMetadata: part.providerMetadata as never,
            }),
          });
        const from = before?.value.length ?? 0;
        if (part.value.length > from)
          out.push({
            type: `${kind}-delta`,
            id,
            delta: part.value.slice(from),
          });
        if (part.state === "done" && before?.state !== "done")
          out.push({ type: `${kind}-end`, id });
        return;
      }
      case "step":
        if (was) return;
        if (this.stepOpen) out.push({ type: "finish-step" });
        out.push({ type: "start-step" });
        this.stepOpen = true;
        return;
      case "call": {
        const before = was as CallNode | undefined;
        const common = {
          toolCallId: part.id,
          ...(part.dynamic && { dynamic: true }),
          ...(part.providerExecuted && { providerExecuted: true }),
        };
        if (!before)
          out.push({
            type: "tool-input-start",
            toolName: part.tool,
            ...common,
            ...(part.title !== undefined && { title: part.title }),
          });
        const from = before?.input.length ?? 0;
        if (part.input.length > from && part.state === "input-streaming")
          out.push({
            type: "tool-input-delta",
            toolCallId: part.id,
            inputTextDelta: part.input.slice(from),
          });
        const inputDone = part.state !== "input-streaming";
        const wasDone =
          before !== undefined && before.state !== "input-streaming";
        if (inputDone && !wasDone)
          out.push({
            type: "tool-input-available",
            toolName: part.tool,
            input: part.input === "" ? undefined : JSON.parse(part.input),
            ...common,
          });
        if (part.approval && part.approval !== before?.approval) {
          if (part.approval.approved === undefined)
            out.push({
              type: "tool-approval-request",
              approvalId: part.approval.id,
              toolCallId: part.id,
            });
          else
            out.push({
              type: "tool-approval-response",
              approvalId: part.approval.id,
              approved: part.approval.approved,
              ...(part.approval.reason !== undefined && {
                reason: part.approval.reason,
              }),
            });
        }
        const result = part.children[0];
        if (result && result !== before?.children[0]) {
          if (result.error !== undefined)
            out.push({
              type: "tool-output-error",
              errorText: result.error,
              ...common,
            });
          else
            out.push({
              type: "tool-output-available",
              output: result.value,
              ...(result.preliminary && { preliminary: true }),
              ...common,
            });
        }
        if (part.state === "output-denied" && before?.state !== "output-denied")
          out.push({ type: "tool-output-denied", toolCallId: part.id });
        return;
      }
      case "source":
        if (was) return;
        out.push(
          part.sourceType === "url"
            ? {
                type: "source-url",
                sourceId: part.id,
                url: part.url,
                ...(part.title !== undefined && { title: part.title }),
              }
            : {
                type: "source-document",
                sourceId: part.id,
                title: part.title,
                mediaType: part.mediaType,
                ...(part.filename !== undefined && { filename: part.filename }),
              },
        );
        return;
      case "file":
        if (was) return;
        out.push({
          type: part.reasoning ? "reasoning-file" : "file",
          url: part.url,
          mediaType: part.mediaType,
        });
        return;
      case "data":
        out.push({
          type: `data-${part.name}`,
          data: part.value,
          ...(part.id !== undefined && { id: part.id }),
        } as Chunk);
        return;
    }
  }
}

/**
 * Reads a tree stream as UI message chunks. A stream that answers a request
 * (`replay: false`) emits only what changed after its mount, since the client
 * already holds the message the mount shows; a reconnect (`replay: true`)
 * emits the mounted message from its start.
 */
export function treeStreamToUIMessageChunks(
  body: ReadableStream<Uint8Array>,
  { replay = false }: { replay?: boolean } = {},
): ReadableStream<Chunk> {
  const emitter = new UIMessageChunkEmitter();
  let tree: ThreadNode | undefined;
  return decodeFrames(body).pipeThrough(
    new TransformStream({
      transform(ops, controller) {
        // The client already holds what a request's mount shows; only a reconnect replays it.
        const base =
          tree ?? (replay ? undefined : applyFrame(undefined, ops.slice(0, 1)));
        tree = applyFrame(tree, ops);
        for (const chunk of emitter.emit(base, tree)) controller.enqueue(chunk);
      },
    }),
  );
}

/**
 * An AI SDK `ChatTransport` that reads the tree stream: pass it to `useChat`
 * (or assistant-ui's `useChatRuntime`) as `transport`. Requests are the same
 * as `DefaultChatTransport`'s; reconnecting gets the tree so far in one mount.
 */
export class TreeChatTransport<UI_MESSAGE extends UIMessage = UIMessage>
  extends HttpChatTransport<UI_MESSAGE>
  implements ChatTransport<UI_MESSAGE>
{
  readonly resumeStreamIsReplay = true;
  private replay = false;

  override sendMessages(
    options: Parameters<ChatTransport<UI_MESSAGE>["sendMessages"]>[0],
  ) {
    this.replay = false;
    return super.sendMessages(options);
  }

  override reconnectToStream(
    options: Parameters<ChatTransport<UI_MESSAGE>["reconnectToStream"]>[0],
  ) {
    this.replay = true;
    return super.reconnectToStream(options);
  }

  protected processResponseStream(stream: ReadableStream<Uint8Array>) {
    return treeStreamToUIMessageChunks(stream, { replay: this.replay });
  }
}
