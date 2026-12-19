// Claude Code's channel notifications (an MCP server's `notifications/claude/channel`, e.g. a board's or nomOS's
// events), which its log keeps as user lines (isMeta, promptSource "system") whose text is one or more
// `<channel source="…" attr="…">body</channel>` blocks. Each block is a step of its own:
//
//   - a person's message relayed by the channel (a board's `message` from a person other than the board, or a
//     `session.message`; a JSON body with `text` and `from`) is a user step: their words, with where they came from
//     in the transcript's message extension (MESSAGE_NAMESPACE `via`: `Simon · LIFE-12`, `Simon · session`), so it reads as
//     a message that came through the channel, not one typed to the agent. A session message doesn't name its sender;
//     it's the board's owner, by the name the board's own messages gave them earlier in the log (`memo`);
//   - anything else is a system step whose first line says what came (`board · step.outcome: …`,
//     `github · pr.merged: …`) and whose later lines are the rest of the body.
//
// The block's source, attributes and whole body (a JSON event as it came) go in the step's extensions (`channel`), so
// nothing of it is lost: the step's text is only what a transcript shows of it.

/** The transcript's extension for a user step that came through a channel (its transcript's MESSAGE_NAMESPACE). */
export const MESSAGE_NAMESPACE = "com.assistant-ui.message";

export interface ChannelStep {
  source: "user" | "system";
  text: string;
  channel: { source: string; attributes: Record<string, string>; body: string };
  /** A person's message: who and where, and what carried it (the channel's name: `board`). */
  via?: { label: string; channel: string };
}

/** What a log's channel blocks taught about the ones after them: the board owner's name. */
export interface ChannelMemo {
  owner?: string;
}

const BLOCK = /<channel source="([^"]*)"([^>]*)>([\s\S]*?)<\/channel>/g;
const ATTR = /([\w.-]+)="([^"]*)"/g;
const ENTITY: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};
const unescape = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|apos);/g, (e) => ENTITY[e]!);
/** A board's prefix to a person's message: "Your owner Simon on LIFE-1: ", "Your owner: ". */
const OWNER = /^Your owner(?: [^:\n]+?)?(?: on [A-Z][A-Z0-9]*-\d+)?: /;
/** The owner's name in that prefix. */
const OWNER_NAME = /^Your owner ([^:\n]+?) on [A-Z][A-Z0-9]*-\d+: /;
/** A board's note on a message it delivers again: "Delivered on this machine before (first at …): … again. ". */
const AGAIN = /^Delivered on this machine before \(.*?\): .*?again\. /;

/** The steps a user line's text makes when it's made of channel blocks only; undefined for any other text. */
export function channelSteps(
  text: string,
  memo: ChannelMemo = {},
): ChannelStep[] | undefined {
  if (!text.includes("<channel ")) return undefined;
  const steps: ChannelStep[] = [];
  let rest = text;
  for (const [whole, source = "", attrs = "", raw = ""] of text.matchAll(
    BLOCK,
  )) {
    rest = rest.replace(whole, "");
    const attributes: Record<string, string> = {};
    for (const [, name, value] of attrs.matchAll(ATTR))
      attributes[name!] = unescape(value!);
    const body = raw.trim();
    const step = stepOf(
      source
        .replace(/^plugin:/, "")
        .split(":")
        .at(-1) ?? source,
      attributes,
      body,
      memo,
    );
    steps.push({ ...step, channel: { source, attributes, body } });
  }
  return steps.length && !rest.trim() ? steps : undefined;
}

function stepOf(
  name: string,
  a: Record<string, string>,
  body: string,
  memo: ChannelMemo,
): Omit<ChannelStep, "channel"> {
  const json = body.startsWith("{") ? parse(body) : undefined;
  if (json) {
    // harness-launcher's events: { name, server, data: <the event> }, or the event itself ({ type, session, message }).
    // A message's `by` is the agent that said it; a person's has none.
    const event = isRecord(json.data) ? json.data : json;
    const message = isRecord(event.message) ? event.message : undefined;
    const said = str(message?.text);
    if (said)
      return str(message!.by)
        ? { source: "system", text: `${str(message!.by)}: ${said}` }
        : {
            source: "user",
            text: said,
            via: { label: `${memo.owner ?? "Owner"} · session`, channel: name },
          };
    const from = str(json.from) ?? str(json.by);
    const words = str(json.text) ?? str(json.message);
    if (words && from && from !== "board" && from !== "nom")
      return {
        source: "user",
        text: words,
        via: { label: from, channel: name },
      };
    const kind = str(json.kind) ?? "event";
    const head =
      kind === "event"
        ? [str(json.source), str(json.name) ?? str(event.type)]
            .filter(Boolean)
            .join(" · ")
        : kind.replace(/_/g, " ");
    const keys = Array.isArray(event.keys)
      ? event.keys.filter((k): k is string => typeof k === "string").join(", ")
      : undefined;
    const what =
      str(json.summary) ??
      words ??
      (keys ||
        [str(json.outbox), str(json.channel), str(json.card)]
          .filter(Boolean)
          .join(" · "));
    return {
      source: "system",
      text: what ? `${head || name}: ${what}` : head || name,
    };
  }
  const type = a.type ?? "event";
  if (
    type === "session.message" ||
    (type === "message" && a.from && a.from !== "board")
  ) {
    const said = body.replace(AGAIN, "");
    const owner = OWNER_NAME.exec(said)?.[1];
    if (owner) memo.owner = owner;
    const sender = type === "message" ? a.from! : (memo.owner ?? "Owner");
    const where = a.task ?? (a.title ? `session ${a.title}` : "session");
    return {
      source: "user",
      text: said.replace(OWNER, ""),
      via: { label: `${sender} · ${where}`, channel: name },
    };
  }
  const [first = "", ...more] = body.split("\n");
  return {
    source: "system",
    text: [`${name} · ${type}: ${first}`, ...more].join("\n").trim(),
  };
}

function parse(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;
