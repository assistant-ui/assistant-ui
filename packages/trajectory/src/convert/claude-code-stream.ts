// The answer Claude Code is writing, from its JSON stream, before its log has it. What was said so far goes through the
// log's own fold as the lines Claude Code will write for it, so the message is the one readMessages gives later.
import { claudeCodeFold } from "./claude-code-fold.ts";
import { isObj, str, toJson, type Json } from "./json.ts";
import { messageFrom, type Message } from "./message.ts";

/** What a delta adds to, by its type. A call's input is taken whole, when it is done. */
const GROWS: Record<string, string> = {
  text_delta: "text",
  thinking_delta: "thinking",
};

interface Answer {
  id: string;
  model: unknown;
  at: string | undefined;
  /** In the order they were begun; `index` names one in the stream. */
  blocks: { index?: unknown; isWhole: boolean; block: Json }[];
  /** The stream's messages with the results of its calls. */
  results: Json[];
  usage: Json;
  /** It came in whole pieces alone. */
  isUnstreamed?: true;
  /** What `usage` says is final. */
  isCounted: boolean;
  stop?: unknown;
  /** The model is done with it, or was stopped. */
  isOver: boolean;
}

const contentOf = ({ message }: Json): Json[] =>
  isObj(message) && Array.isArray(message.content)
    ? message.content.filter(isObj)
    : [];

function messageOf(answer: Answer): Message {
  const { id, model, at, blocks, results, usage, stop } = answer;
  const fold = claudeCodeFold({ path: "", session: "" });
  const lines: Json[] = [
    {
      type: "assistant",
      uuid: id,
      timestamp: at,
      message: {
        id,
        model,
        content: blocks.map(({ block }) => block),
        stop_reason: stop,
        ...(answer.isCounted && { usage }),
      },
    },
    ...results,
  ];
  lines.forEach((line, i) => fold.line(toJson(line), i + 1));
  const isStopped = answer.isOver && !str(stop);
  const calls = blocks.flatMap(({ block }) => str(block.id) ?? []);
  return messageFrom(fold.steps[0]!, {
    id,
    harness: "claude-code",
    isLast: !answer.isOver,
    running: new Set(isStopped ? [] : calls),
  });
}

/**
 * Follows one session: give `push` each message of Claude Code's JSON stream (`--output-format stream-json` with
 * `--include-partial-messages`), or of the Agent SDK's `query` (with `includePartialMessages`), in order. It returns the
 * answer being written, which stays, with the results of its calls, until the next one begins, so the log can take over
 * (its end can come some time after the turn's); undefined before the first. It is the same object until the answer changes.
 */
export function claudeCodeStream(): {
  push(message: { type: string }): Message | undefined;
} {
  let answer: Answer | undefined;
  let current: Message | undefined;
  /** When the model was last asked. */
  let askedAt: string | undefined;

  const begin = (id: string, { model, usage }: Json, at?: string) => {
    answer = {
      id,
      model,
      at: askedAt ?? at,
      blocks: [],
      results: [],
      usage: isObj(usage) ? { ...usage } : {},
      isCounted: false,
      isOver: false,
    };
    askedAt = undefined;
    return answer;
  };

  /** Takes an event of the Messages API's stream; whether it changed the answer. */
  const take = (event: Json): boolean => {
    if (event.type === "message_start") {
      const message = isObj(event.message) ? event.message : {};
      const id = str(message.id);
      // what follows is nobody's, and no more of the answer before
      if (id) begin(id, message);
      else answer = undefined;
      return !!id;
    }
    if (!answer) return false;
    const { index } = event;
    const delta = isObj(event.delta) ? event.delta : {};
    if (event.type === "content_block_start" && isObj(event.content_block)) {
      const block = { ...event.content_block };
      answer.blocks.push({ index, isWhole: false, block });
    } else if (event.type === "content_block_delta") {
      const key = GROWS[str(delta.type) ?? ""];
      const more = key && str(delta[key]);
      const growing = answer.blocks.find((one) => one.index === index);
      if (!key || !more || !growing || growing.isWhole) return false;
      growing.block[key] = (str(growing.block[key]) ?? "") + more;
    } else if (event.type === "message_delta") {
      answer.stop = delta.stop_reason;
      if (isObj(event.usage)) Object.assign(answer.usage, event.usage);
      answer.isCounted = true;
    } else if (event.type === "message_stop" && !answer.isOver) {
      answer.isOver = true;
      // with a reason to stop it says that it is done already
      return !str(answer.stop);
    } else return false;
    return true;
  };

  /** Takes a finished piece of an answer: what it says counts, whatever the deltas were. */
  const finish = (piece: Json): boolean => {
    const message = isObj(piece.message) ? piece.message : {};
    const id = str(message.id);
    // What Claude Code says itself (an API error, a command's answer) comes whole, and can have another id in the log.
    if (!id || message.model === "<synthetic>") return false;
    let to = answer;
    if (to?.id !== id) {
      // one that wasn't streamed
      to = begin(id, message, str(piece.timestamp));
      to.isUnstreamed = true;
      to.isCounted = isObj(message.usage);
    } else if (to.isUnstreamed && isObj(message.usage))
      to.usage = { ...message.usage };
    for (const block of contentOf(piece)) {
      const same = to.blocks.find(
        (one) =>
          !one.isWhole &&
          one.block.type === block.type &&
          one.block.id === block.id,
      );
      if (same) Object.assign(same, { block, isWhole: true });
      else to.blocks.push({ isWhole: true, block });
    }
    if (str(message.stop_reason)) to.stop = message.stop_reason;
    if (piece.aborted === true) to.isOver = true;
    return true;
  };

  const answers = (message: Json): boolean => {
    const calls = new Set(answer?.blocks.map(({ block }) => block.id));
    const content = contentOf(message).filter(
      (c) => c.type === "tool_result" && calls.has(c.tool_use_id),
    );
    if (!answer || !content.length) return false;
    const meta: unknown[] = Array.isArray(message.tool_result_meta)
      ? message.tool_result_meta
      : [];
    for (const result of content) {
      const own = meta.filter(isObj).find((m) => m.id === result.tool_use_id);
      answer.results.push({
        type: "user",
        uuid: `${message.uuid} ${result.tool_use_id}`,
        parentUuid: answer.id,
        timestamp: message.timestamp,
        message: { content: [result] },
        ...(content.length === 1 && {
          toolUseResult: message.tool_use_result,
        }),
        toolDenialKind: own?.non_execution_kind,
        permissionDecision: own?.permission_decision,
      });
    }
    return true;
  };

  return {
    push(message) {
      const m: Json = message;
      // A subagent's own messages come in its parent's stream.
      if (str(m.parent_tool_use_id)) return current;
      let isChanged = false;
      if (m.type === "stream_event" && isObj(m.event))
        isChanged = take(m.event);
      else if (m.type === "assistant") isChanged = finish(m);
      else if (m.type === "user") isChanged = answers(m);
      else if (m.type === "system" && m.status === "requesting")
        askedAt = str(m.written_at);
      else if (m.type === "result" && answer && !answer.isOver)
        isChanged = answer.isOver = true;
      if (isChanged && answer) {
        const next = messageOf(answer);
        // a finished piece often says what its deltas said
        const isSame =
          m.type === "assistant" && toJson(next) === toJson(current);
        if (!isSame) current = next;
      }
      return current;
    },
  };
}
