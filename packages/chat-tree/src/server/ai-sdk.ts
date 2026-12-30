import type { UIMessageChunk } from "ai";
import type { ConversationBuilder } from "./builder.ts";

/**
 * Writes an AI SDK UI message stream (`streamText(...).toUIMessageStream()`)
 * into the conversation's tree, for `Conversation.run`. Sources, files and
 * data parts have no node yet and are skipped.
 *
 * Experimental: any release can change it.
 */
export const fromUIMessageStream =
  (stream: ReadableStream<UIMessageChunk>) =>
  async (
    builder: ConversationBuilder,
    changed: () => void | Promise<void>,
  ): Promise<void> => {
    let error: string | undefined;
    const reader = stream.getReader();
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      switch (chunk.type) {
        case "start":
          builder.startAssistant(chunk.messageId);
          break;
        case "text-start":
        case "text-delta":
          builder.appendText(
            "prose",
            chunk.id,
            chunk.type === "text-delta" ? chunk.delta : "",
          );
          break;
        case "text-end":
          builder.endText("prose", chunk.id);
          break;
        case "reasoning-start":
        case "reasoning-delta":
          builder.appendText(
            "reasoning",
            chunk.id,
            chunk.type === "reasoning-delta" ? chunk.delta : "",
          );
          break;
        case "reasoning-end":
          builder.endText("reasoning", chunk.id);
          break;
        case "tool-input-start":
          builder.startToolCall(chunk.toolCallId, chunk.toolName);
          break;
        case "tool-input-delta":
          builder.appendToolArgs(chunk.toolCallId, chunk.inputTextDelta);
          break;
        case "tool-input-available":
          builder.setToolArgs(chunk.toolCallId, chunk.toolName, chunk.input);
          break;
        case "tool-input-error":
          builder.setToolArgs(chunk.toolCallId, chunk.toolName, chunk.input);
          builder.setToolResult(chunk.toolCallId, { error: chunk.errorText });
          break;
        case "tool-approval-request":
          // The server answers an automatic one itself, in the same stream.
          if (chunk.isAutomatic) continue;
          builder.requestToolApproval(chunk.toolCallId);
          break;
        case "tool-output-available":
          builder.setToolResult(chunk.toolCallId, {
            value: chunk.output,
            preliminary: chunk.preliminary ?? false,
          });
          break;
        case "tool-output-error":
          builder.setToolResult(chunk.toolCallId, { error: chunk.errorText });
          break;
        case "tool-output-denied":
          builder.setToolResult(chunk.toolCallId, { error: "denied" });
          break;
        case "error":
          error = chunk.errorText;
          break;
        default:
          continue;
      }
      await changed();
    }
    if (error !== undefined) throw new Error(error);
  };
