// A step as the message a chat shows: plain JSON, small enough to send. A tool's output is a preview and its size.
import type { Action, ContentPart, Step } from "../types.ts";
import { RECEIPT } from "../tree/background.ts";
import { MESSAGE_NAMESPACE, type ChannelStep } from "./claude-code-channels.ts";
import { shorten, writeJson } from "./json.ts";
import { NAMESPACE } from "./shared.ts";

/** One answer from the model, one thing a person wrote, or one thing the harness put in. */
export interface Message {
  type: "message";
  /** Stable within the harness's record: the same one when it is read again, or from another place in it. */
  id: string;
  /** system: written by the harness (a notification, a channel's event, a compaction, an API error). */
  role: "user" | "assistant" | "system";
  /** streaming: the model isn't done with it, as far as the harness's record shows; some never show it. */
  status: "streaming" | "done" | "interrupted" | "failed";
  /** Whose record it is from, by the converter's agent name. */
  harness: string;
  model?: string;
  /**
   * Who a message that isn't the model's came from, as the log says it; `signed` only repeats that harness-launcher checked
   * the words' signature before it passed them on.
   */
  from?: { name?: string; channel?: string; event?: string; signed?: true };
  /** When it started, ISO 8601. */
  at?: string;
  /** What the harness recorded for this one answer; input counts the cached ones too. */
  tokens?: { input?: number; output?: number };
  /** In the order they were written. */
  children: MessagePart[];
  /** Set by who sends messages on, never by readMessages: this many parts, the last ones, were left out as too large. */
  more?: number;
}

export type MessagePart =
  /** Markdown, as the agent wrote it. `bytes`, here and below: how large it was, set by who cuts it to send it on, never by readMessages. */
  | { type: "text" | "reasoning"; text: string; bytes?: number }
  | MessageCall
  /** A picture or file: that it is there, never its bytes. */
  | { type: "media"; mediaType: string }
  /** The model's memory was replaced here by a summary; the messages above stay readable. */
  | { type: "compaction"; summary?: string; bytes?: number }
  | { type: "error"; message: string; bytes?: number };

/** A tool call, whole: what went in and what came out. */
export interface MessageCall {
  type: "call";
  id: string;
  name: string;
  /** unknown: the conversation went on without a result. */
  status: "running" | "done" | "failed" | "unknown";
  /**
   * Whole, but a string in it longer than 16,000 characters is cut, and what is nested deeper than 100 levels is the text
   * "[nested too deep]"; `inputBytes` then says how big it all was, where that can be told.
   */
  input: Record<string, unknown>;
  inputBytes?: number;
  /** The first 2,000 characters of the output, once there is some. A command left running keeps what names its task, last. */
  preview?: string;
  /** The whole output's size in UTF-8, when it is text and the harness's record holds the whole of it. */
  bytes?: number;
  /** Why it failed, where its output doesn't say it. */
  error?: string;
  /** Experimental. Why it has no output of its own: it wasn't allowed, by a person or a rule, or the turn was stopped. Claude Code's alone. */
  ended?: "denied" | "stopped";
  /** Experimental. What a person answered to a question the agent asked with this call, by the question's text. Claude Code's alone. */
  answers?: Record<string, string>;
  /** For a call that started a sub-agent. `thread`: its own conversation, once the record names it. */
  subagent?: { name?: string; thread?: string };
}

const ROLES: Record<string, Message["role"]> = {
  agent: "assistant",
  user: "user",
};
const PREVIEW = 2_000;
const INPUT_STRING = 16_000;

export const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** The first `max` UTF-16 code units, never half a surrogate pair. */
export const head = (text: string, max: number) =>
  text.length <= max
    ? text
    : text.slice(0, /[\uD800-\uDBFF]/.test(text[max - 1]!) ? max - 1 : max);

/** A command's output's start. What says that it was left running, and names its task, can stand further down: that stays, last. */
export function startOf(text: string, max: number): string {
  const start = head(text, max);
  const receipt = start === text ? undefined : RECEIPT.exec(text)?.[0];
  return receipt === undefined || start.includes(receipt)
    ? start
    : `${head(text, Math.max(0, max - receipt.length - 1))}\n${receipt}`;
}

/** A call's output as one text, and its size where it is text and the record holds the whole of it. */
export function outputOf(action: Action): { text?: string; bytes?: number } {
  let isWhole = !action.truncated_fields?.["output"];
  const text = action.output
    ?.map(({ text, source, data, truncated_fields }) => {
      const part = writeJson(data);
      // A picture's bytes aren't here, and a part can be cut already.
      if (source || truncated_fields || (text === undefined && !part.isWhole))
        isWhole = false;
      return source ? `[${source.media_type}]` : (text ?? part.json);
    })
    .join("\n");
  // Claude Code keeps a large output in a file of its own and only its start in the log, unless the reader had the file.
  const isRead =
    action.extensions?.[NAMESPACE]?.["persisted_output"] !== undefined;
  const isAll = isWhole && (isRead || !text?.startsWith("<persisted-output>"));
  return {
    ...(text !== undefined && { text }),
    ...(text !== undefined && isAll && { bytes: bytesOf(text) }),
  };
}

function callOf(action: Action, isRunning: boolean): MessageCall {
  const args = action.arguments ?? {};
  const { json, isWhole: isKnown } = writeJson(args);
  const input = shorten(args, (text) =>
    head(text, INPUT_STRING),
  ) as typeof args;
  const { text: output, bytes } = outputOf(action);
  const { agent_name: name, trajectory_id: thread } =
    action.canonical?.subagent ?? {};
  const { ended, answers } = (action.extensions?.[NAMESPACE] ?? {}) as Pick<
    MessageCall,
    "ended" | "answers"
  >;
  const why = action.errored ? action.error?.message : undefined;
  return {
    type: "call",
    id: action.action_id,
    name: action.name ?? "tool",
    status: action.errored
      ? "failed"
      : action.output || action.end_time
        ? "done"
        : isRunning
          ? "running"
          : "unknown",
    input,
    ...(isKnown &&
      JSON.stringify(input) !== json && { inputBytes: bytesOf(json) }),
    ...(output !== undefined && {
      preview: (action.canonical?.shell_command ? startOf : head)(
        output,
        PREVIEW,
      ),
      ...(bytes !== undefined && { bytes }),
    }),
    ...(why && !output?.startsWith(why) && { error: head(why, PREVIEW) }),
    ...(ended && { ended }),
    ...(answers && { answers }),
    ...(action.canonical?.subagent && {
      subagent: { ...(name && { name }), ...(thread && { thread }) },
    }),
  };
}

function partOf(
  part: ContentPart,
  step: Step,
  isRunning: (call: string) => boolean,
): MessagePart[] {
  const { type, source } = part;
  if (type === "action")
    return (step.actions ?? [])
      .filter(({ action_id }) => action_id === part.action_id)
      .map((action) => callOf(action, isRunning(action.action_id)));
  if (source) return [{ type: "media", mediaType: source.media_type }];
  const text = part.text ?? part.reasoning?.text;
  return text && text !== step.error?.message
    ? [{ type: type === "reasoning" ? "reasoning" : "text", text }]
    : [];
}

/** Where a channel's event, or a person's words it brought, came from, by what its own line says. */
function fromOf({ source, extensions }: Step): Message["from"] {
  const channel = extensions?.[NAMESPACE]?.["channel"] as
    | ChannelStep["channel"]
    | undefined;
  if (!channel) return undefined;
  const isSigned = extensions?.[MESSAGE_NAMESPACE]?.["signed"] === true;
  const { server, event, type, from, signer } = channel.attributes;
  const name = isSigned ? signer : source === "user" ? from : undefined;
  const what = event ?? type;
  return {
    ...(name && { name }),
    channel: server ?? channel.source,
    ...(what && { event: what }),
    ...(isSigned && { signed: true }),
  };
}

/**
 * A step as a message; `isLast`: nothing a person or the model wrote follows it. `running`: the calls the harness's
 * record says are running; without it, the last message's without a result are. `marksEnd`: every answer that
 * finished has a stop reason in the record.
 */
export function messageFrom(
  step: Step,
  {
    id,
    harness,
    isLast,
    running,
    marksEnd = true,
  }: {
    id: string;
    harness: string;
    isLast: boolean;
    running?: ReadonlySet<string>;
    marksEnd?: boolean | undefined;
  },
): Message {
  const { metrics, compaction, error, stop_reason: stop } = step;
  // A call of an answer whose turn is over got no result, and won't.
  const isOpen = isLast && (!stop || stop === "tools");
  const children = (step.content ?? []).flatMap((part) =>
    partOf(part, step, (call) => running?.has(call) ?? isOpen),
  );
  const summary = compaction?.summary;
  if (compaction)
    children.push({ type: "compaction", ...(summary && { summary }) });
  if (error) children.push({ type: "error", message: error.message ?? "" });
  const { input_tokens: input, output_tokens: output } = metrics ?? {};
  const from = fromOf(step);
  const isOver =
    step.source !== "agent" ||
    (stop ? stop !== "cancelled" : !marksEnd && (metrics || !isLast));
  return {
    type: "message",
    id,
    role: ROLES[step.source] ?? "system",
    status:
      error || stop === "errored"
        ? "failed"
        : isOver
          ? "done"
          : stop || !isLast
            ? "interrupted"
            : "streaming",
    harness,
    ...(step.model?.name && { model: step.model.name }),
    ...(from && { from }),
    ...(step.start_time && { at: step.start_time }),
    ...(metrics && {
      tokens: {
        ...(input !== undefined && { input }),
        ...(output !== undefined && { output }),
      },
    }),
    children,
  };
}
