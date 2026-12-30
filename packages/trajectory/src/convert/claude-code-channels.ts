// Claude Code's channel notifications (an MCP server's `notifications/claude/channel`, e.g. a board's or nomOS's
// events), which its log keeps as user lines (isMeta, promptSource "system") whose text is one or more
// `<channel source="…" attr="…">body</channel>` blocks. Each block is a step of its own:
//
//   - a person's message relayed by the channel (a board's `message` from a person other than the board, or a
//     `session.message`; a JSON body with `text` and `from`) is a user step: their words, with where they came from
//     in the transcript's message extension (MESSAGE_NAMESPACE `via`: `Simon · LIFE-12`, `Simon · session`), so it reads as
//     a message that came through the channel, not one typed to the agent. A session message doesn't name its sender;
//     it's the board's owner, by the name the board's own messages gave them earlier in the log (`memo`);
//   - words a person sent the agent through harness-launcher, which checked their signature, are a user step under the id
//     the person's page gave them (`message_id`), when the line itself is a channel's: the same tag in text somebody
//     typed or pasted proves nothing;
//   - anything else is a system step whose first line says what came (`board · step.outcome: …`,
//     `github · pr.merged: …`) and whose later lines are the rest of the body.
//
// The block's source, attributes and whole body (a JSON event as it came) go in the step's extensions (`channel`), so
// nothing of it is lost: the step's text is only what a transcript shows of it.

import { NAMESPACE } from "./shared.ts";

/** The transcript's extension for a user step that came through a channel (its transcript's MESSAGE_NAMESPACE). */
export const MESSAGE_NAMESPACE = "com.assistant-ui.message";

export interface ChannelStep {
  source: "user" | "system";
  text: string;
  channel: { source: string; attributes: Record<string, string>; body: string };
  /** A person's message: who and where, and what carried it (the channel's name: `board`). */
  via?: { label: string; channel: string };
  /** Words whose signature harness-launcher checked, and the id they were sent under. */
  signed?: { id?: string };
}

/** What a trajectory's step says of it; `lines`: the log's lines it comes from, where they aren't told later. */
export const stepFields = (
  { source, text, channel, via, signed }: ChannelStep,
  lines?: [number, number],
) => ({
  ...(signed?.id && { event_ids: [signed.id] }),
  source,
  content: [{ type: "text", text }],
  extensions: {
    [NAMESPACE]: { channel, ...(lines && { lines }) },
    ...(via && {
      [MESSAGE_NAMESPACE]: { via, ...(signed && { signed: true }) },
    }),
  },
});

/** What a log's channel blocks taught about the ones after them: the board owner's name. */
export interface ChannelMemo {
  owner?: string;
}

const OPEN = '<channel source="';
const CLOSE = "</channel>";

/**
 * Each `<channel source="…" …>body</channel>` block in `text`, in order, and the text outside them: the first `"` ends
 * the source, the first `>` after it the attributes, and the first `</channel>` after that the body. A start whose block
 * doesn't close means no later one closes either, so the scan stops there.
 */
function blocksOf(text: string) {
  const blocks: { source: string; attrs: string; raw: string }[] = [];
  let rest = "";
  let at = 0;
  for (
    let start = text.indexOf(OPEN);
    start >= 0;
    start = text.indexOf(OPEN, at)
  ) {
    const quote = text.indexOf('"', start + OPEN.length);
    const gt = quote < 0 ? -1 : text.indexOf(">", quote + 1);
    const end = gt < 0 ? -1 : text.indexOf(CLOSE, gt + 1);
    if (end < 0) break;
    blocks.push({
      source: text.slice(start + OPEN.length, quote),
      attrs: text.slice(quote + 1, gt),
      raw: text.slice(gt + 1, end),
    });
    rest += text.slice(at, start);
    at = end + CLOSE.length;
  }
  return { blocks, rest: rest + text.slice(at) };
}

const isNameChar = (c: string) => /[\w.-]/.test(c);

/** A block's `name="value"` attributes, read left to right: a run of name characters right before `="`, then its value up to the next `"`. */
function attributesOf(attrs: string): Record<string, string> {
  const out: Record<string, string> = {};
  let i = 0;
  while (i < attrs.length) {
    if (!isNameChar(attrs[i]!)) {
      i++;
      continue;
    }
    let e = i;
    while (e < attrs.length && isNameChar(attrs[e]!)) e++;
    if (!attrs.startsWith('="', e)) {
      i = e + 1;
      continue;
    }
    const quote = attrs.indexOf('"', e + 2);
    if (quote < 0) break;
    out[attrs.slice(i, e)] = unescape(attrs.slice(e + 2, quote));
    i = quote + 1;
  }
  return out;
}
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
const AGAIN = "Delivered on this machine before (";

/** A message without the board's note that it delivers it again, which ends at the first "again. " after the first "): " on its first line. */
function withoutAgain(said: string): string {
  if (!said.startsWith(AGAIN)) return said;
  const line = said.slice(0, said.search(/[\n\r\u2028\u2029]|$/));
  const close = line.indexOf("): ", AGAIN.length);
  const again = close < 0 ? -1 : line.indexOf("again. ", close + 3);
  return again < 0 ? said : said.slice(again + "again. ".length);
}

const MESSAGE_ID = /^[\w-]{8,64}$/;
const REMINDER = ["<system-reminder>", "</system-reminder>"] as const;
const LAUNCHER = "plugin:harness-launcher:channel";
const TOLD = "harness-launcher";

/** A step whose words harness-launcher didn't check: whoever they say they are from, they aren't shown as a person's. */
const asEvent = ({ via, ...step }: ChannelStep): ChannelStep => ({
  ...step,
  source: "system",
  text: via ? `${via.label}: ${step.text}` : step.text,
});

/**
 * A person's words, when they are all of a line that a channel brought, but for Claude Code's reminders before them. The
 * mark of the line vouches for its first tag alone, which Claude Code writes: another channel's text could go on with a
 * tag like it. harness-launcher escapes the words, so a `<` among them isn't its.
 */
function signedStep(text: string, source = LAUNCHER): ChannelStep | undefined {
  const open = `${OPEN}${source}"`;
  let line = text.trim();
  while (line.startsWith(REMINDER[0])) {
    const end = line.indexOf(REMINDER[1]);
    if (end < 0) return undefined;
    line = line.slice(end + REMINDER[1].length).trimStart();
  }
  const tag = line.indexOf(">");
  if (!line.startsWith(open) || !line.endsWith(CLOSE)) return undefined;
  const body = line.slice(tag + 1, -CLOSE.length);
  const attributes = attributesOf(line.slice(open.length, tag));
  const { server, trust, signer, message_id: id } = attributes;
  if (body.includes("<") || server !== "person" || trust !== "signed")
    return undefined;
  return {
    source: "user",
    text: unescape(body.trim()),
    via: { label: signer ?? "Owner", channel: "harness-launcher" },
    signed: { ...(id && MESSAGE_ID.test(id) && { id }) },
    channel: { source, attributes, body },
  };
}

/**
 * The steps a user line's text makes when it's made of channel blocks only; undefined for any other text. `isChannel`:
 * Claude Code itself says that a channel brought the line.
 */
export function channelSteps(
  text: string,
  memo: ChannelMemo = {},
  isChannel = false,
): ChannelStep[] | undefined {
  if (!text.includes("<channel ")) return undefined;
  const signed = isChannel ? signedStep(text) : undefined;
  if (signed) return [signed];
  const steps: ChannelStep[] = [];
  const { blocks, rest } = blocksOf(text);
  for (const { source, attrs, raw } of blocks) {
    const attributes = attributesOf(attrs);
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
    const block = { ...step, channel: { source, attributes, body } };
    const isTold = source === LAUNCHER || source === TOLD;
    steps.push(isTold ? asEvent(block) : block);
  }
  return steps.length && !rest.trim() ? steps : undefined;
}

/**
 * The steps of a message that harness-launcher gave an agent without channels, such as Codex: its events, each a channel
 * block, and sentences of its own ("harness-launcher: …"), a blank line between them; undefined for any other text.
 * `isMarked`: it says that the whole text is its own. Then a block that says it is signed is, wherever it stands: every
 * block's body and attributes are escaped, whoever they are from, so none can close its block and open another.
 * Without the mark the words could be anybody's, and nobody's are signed.
 */
export function launcherSteps(
  text: string,
  isMarked: boolean,
): ChannelStep[] | undefined {
  const parts: string[] = [];
  let isOpen = false;
  for (const piece of text.trim().split("\n\n")) {
    const isBlock = piece.startsWith(`${OPEN}${TOLD}"`);
    if (isOpen) parts.push(`${parts.pop()}\n\n${piece}`);
    else if (isBlock || piece.startsWith(`${TOLD}: `)) parts.push(piece);
    else return undefined;
    isOpen = (isOpen || isBlock) && !piece.endsWith(CLOSE);
  }
  if (isOpen) return undefined;
  const steps: ChannelStep[] = [];
  for (const body of parts) {
    if (!body.startsWith(OPEN)) {
      const channel = { source: TOLD, attributes: { event: "notice" }, body };
      steps.push({ source: "system", text: body, channel });
      continue;
    }
    const signed = isMarked ? signedStep(body, TOLD) : undefined;
    const events = signed ? [signed] : channelSteps(body)?.map(asEvent);
    // Text beside a block is nobody's part: it all stays as it is, rather than lose that.
    if (!events) return undefined;
    steps.push(...events);
  }
  return steps;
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
    const said = withoutAgain(body);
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
