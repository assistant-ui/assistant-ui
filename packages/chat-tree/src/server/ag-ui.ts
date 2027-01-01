import type { BaseEvent } from "@ag-ui/core";
import type { ConversationBuilder } from "./builder.ts";

/** AG-UI events as this file reads them: the type, and the fields by name. */
type Event = BaseEvent & Record<string, any>;

const HANDLED: ReadonlySet<string> = new Set([
  "RUN_STARTED",
  "RUN_ERROR",
  "TEXT_MESSAGE_START",
  "TEXT_MESSAGE_CONTENT",
  "TEXT_MESSAGE_CHUNK",
  "TEXT_MESSAGE_END",
  "REASONING_MESSAGE_START",
  "REASONING_MESSAGE_CONTENT",
  "REASONING_MESSAGE_CHUNK",
  "REASONING_MESSAGE_END",
  "TOOL_CALL_START",
  "TOOL_CALL_ARGS",
  "TOOL_CALL_CHUNK",
  "TOOL_CALL_END",
  "TOOL_CALL_RESULT",
]);

/**
 * Writes an AG-UI event stream into the conversation's tree, for
 * `Conversation.run`. State, activity and custom events, and everything a
 * subagent produced, have no node yet and are skipped.
 *
 * Experimental: any release can change it.
 */
export const fromAgUiEvents =
  (events: AsyncIterable<BaseEvent>) =>
  async (
    builder: ConversationBuilder,
    changed: () => void | Promise<void>,
  ): Promise<void> => {
    const names = new Map<string, string>();
    /** Messages of other roles, whose later events carry only their id. */
    const skipped = new Set<string>();
    /** What `*_CHUNK` events opened: only its first chunk must carry the id, and nothing says it ended. */
    let open: { type: string; id: string } | undefined;
    const close = () => {
      if (open?.type === "TEXT_MESSAGE_CHUNK")
        builder.endText("prose", open.id);
      else if (open?.type === "REASONING_MESSAGE_CHUNK")
        builder.endText("reasoning", open.id);
      else if (open?.type === "TOOL_CALL_CHUNK")
        builder.setToolArgs(open.id, names.get(open.id) ?? "");
      open = undefined;
    };
    for await (const base of events) {
      const e = base as Event;
      if (!HANDLED.has(e.type) || e["subagentRunId"] !== undefined) continue;
      let id: string | undefined = e["messageId"];
      if (e.type.startsWith("TOOL_CALL_")) id = e["toolCallId"];
      if (e.type.endsWith("_CHUNK") && open?.type === e.type) id ??= open.id;
      if (open && (open.type !== e.type || open.id !== id)) close();
      if (e.type.endsWith("_CHUNK") && id !== undefined)
        open = { type: e.type, id };
      switch (e.type) {
        case "RUN_STARTED":
          builder.startAssistant();
          break;
        case "TEXT_MESSAGE_START":
        case "TEXT_MESSAGE_CONTENT":
        case "TEXT_MESSAGE_CHUNK":
          if (id === undefined) continue;
          if (e["role"] !== undefined && e["role"] !== "assistant")
            skipped.add(id);
          if (skipped.has(id)) continue;
          builder.appendText("prose", id, e["delta"] ?? "");
          break;
        case "TEXT_MESSAGE_END":
          if (id === undefined) continue;
          builder.endText("prose", id);
          break;
        case "REASONING_MESSAGE_START":
        case "REASONING_MESSAGE_CONTENT":
        case "REASONING_MESSAGE_CHUNK":
          if (id === undefined) continue;
          builder.appendText("reasoning", id, e["delta"] ?? "");
          break;
        case "REASONING_MESSAGE_END":
          if (id === undefined) continue;
          builder.endText("reasoning", id);
          break;
        case "TOOL_CALL_START":
        case "TOOL_CALL_CHUNK":
          if (id === undefined) continue;
          if (e["toolCallName"] !== undefined) names.set(id, e["toolCallName"]);
          builder.startToolCall(id, names.get(id) ?? "");
          if (e["delta"]) builder.appendToolArgs(id, e["delta"]);
          break;
        case "TOOL_CALL_ARGS":
          if (id === undefined) continue;
          builder.appendToolArgs(id, e["delta"] ?? "");
          break;
        case "TOOL_CALL_END":
          if (id === undefined) continue;
          builder.setToolArgs(id, names.get(id) ?? "");
          break;
        case "TOOL_CALL_RESULT":
          if (id === undefined) continue;
          builder.setToolResult(id, { value: e["content"] });
          break;
        case "RUN_ERROR":
          throw new Error(e["message"] ?? "error");
      }
      await changed();
    }
    close();
  };
