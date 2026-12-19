import type { BaseEvent } from "@ag-ui/core";
import type { ConversationBuilder } from "./builder.ts";

/** AG-UI events as this file reads them: the type, and the fields by name. */
type Event = BaseEvent & Record<string, any>;

/**
 * Writes an AG-UI event stream into the conversation's tree, for
 * `Conversation.run`. State, activity, subagent and custom events have no
 * node yet and are skipped.
 */
export const fromAgUiEvents =
  (events: AsyncIterable<BaseEvent>) =>
  async (builder: ConversationBuilder, changed: () => void): Promise<void> => {
    const names = new Map<string, string>();
    for await (const base of events) {
      const e = base as Event;
      switch (e.type) {
        case "RUN_STARTED":
          builder.startAssistant();
          break;
        case "TEXT_MESSAGE_START":
        case "TEXT_MESSAGE_CONTENT":
        case "TEXT_MESSAGE_CHUNK":
          if (e["role"] !== undefined && e["role"] !== "assistant") continue;
          if (e["messageId"] === undefined) continue;
          await builder.appendText("prose", e["messageId"], e["delta"] ?? "");
          break;
        case "REASONING_MESSAGE_START":
        case "REASONING_MESSAGE_CONTENT":
        case "REASONING_MESSAGE_CHUNK":
          if (e["messageId"] === undefined) continue;
          await builder.appendText(
            "reasoning",
            e["messageId"],
            e["delta"] ?? "",
          );
          break;
        case "TOOL_CALL_START":
        case "TOOL_CALL_CHUNK":
          if (e["toolCallId"] === undefined) continue;
          if (e["toolCallName"] !== undefined)
            names.set(e["toolCallId"], e["toolCallName"]);
          builder.startToolCall(e["toolCallId"], e["toolCallName"] ?? "");
          if (e["delta"]) builder.appendToolArgs(e["toolCallId"], e["delta"]);
          break;
        case "TOOL_CALL_ARGS":
          builder.appendToolArgs(e["toolCallId"], e["delta"]);
          break;
        case "TOOL_CALL_END":
          builder.setToolArgs(
            e["toolCallId"],
            names.get(e["toolCallId"]) ?? "",
          );
          break;
        case "TOOL_CALL_RESULT":
          builder.setToolResult(e["toolCallId"], { value: e["content"] });
          break;
        case "RUN_ERROR":
          throw new Error(e["message"] ?? "error");
        default:
          continue;
      }
      changed();
    }
  };
