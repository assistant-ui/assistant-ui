import type { Action } from "../types.ts";
import { outputOf } from "./action.ts";
import { proseOf } from "./markdown.ts";
import type { Notice } from "./nodes.ts";
import { joinLines, noticeBlocks, withoutUsage } from "./scan.ts";

/** A Claude Code background launch's receipt: harness text no one should read. */
const isLaunchReceipt = (output: string) =>
  /^Async agent launched\b/.test(output.trimStart());

export const isBackground = (action: Action) => {
  const background = action.arguments?.["run_in_background"];
  return (
    background === true ||
    background === "true" ||
    isLaunchReceipt(outputOf(action))
  );
};

/** A finished subagent's own words, without the ids and usage its harness adds after them. */
export const resultOf = (output: string) =>
  withoutUsage(output)
    .replace(/^agentId:.*$/gm, "")
    .trim();

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** A numeric reference's character (`#38`, `#x26`); none past Unicode's last code point. */
function codePoint(reference: string): string | undefined {
  const hex = reference[1] === "x" || reference[1] === "X";
  const n = parseInt(reference.slice(hex ? 2 : 1), hex ? 16 : 10);
  return Number.isInteger(n) && n >= 0 && n <= 0x10ffff
    ? String.fromCodePoint(n)
    : undefined;
}

/** A tag's text, its XML character references decoded; a malformed one kept as written. */
const tagOf = (xml: string, tag: string) =>
  new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)
    .exec(xml)?.[1]
    ?.trim()
    .replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
      e[0] === "#" ? (codePoint(e) ?? `&${e};`) : ENTITIES[e.toLowerCase()]!,
    ) || undefined;

/** A background task's `<task-notification>`, as Claude Code writes one into the conversation. */
export interface TaskNotice {
  /** When the notification came (ms since the epoch), where the trace says. */
  at?: number;
  toolUseId?: string | undefined;
  status?: string | undefined;
  summary?: string | undefined;
  result?: string | undefined;
  usage?: string | undefined;
}

/** A system message as its text, task notifications and reminders, in the order they came. */
export function segmentsOf(
  text: string,
): (TaskNotice | { reminder: string } | string)[] {
  const segments: (TaskNotice | { reminder: string } | string)[] = [];
  let from = 0;
  for (const block of noticeBlocks(text)) {
    const before = text.slice(from, block.start).trim();
    if (before) segments.push(before);
    const xml = block.body;
    if (block.tag === "system-reminder") {
      segments.push({ reminder: xml.trim() });
      from = block.end;
      continue;
    }
    segments.push({
      toolUseId: tagOf(xml, "tool-use-id"),
      status: tagOf(xml, "status"),
      summary: tagOf(xml, "summary"),
      result: tagOf(xml, "result"),
      usage: tagOf(xml, "usage"),
    });
    from = block.end;
  }
  const after = text.slice(from).trim();
  if (after) segments.push(after);
  return segments;
}

/** A notification's `<usage>` (its tokens, tool uses and duration, as tags or `name: value` lines). */
function usageOf(
  usage: string,
): Pick<Notice, "ms" | "tokens" | "toolUses" | "usage"> {
  // Claude Code writes each figure as a tag (`<tool_uses>6</tool_uses>`); some writers as `name: value` lines.
  const facts = new Map<string, number>();
  for (const m of usage.matchAll(/<([\w-]+)>\s*(\d+)\s*<\/\1>/g))
    facts.set(m[1]!, Number(m[2]));
  for (const line of usage.split(/\r\n|[\n\r\u2028\u2029]/)) {
    const m = /^([\w-]+)\s*:\s*(\d+)$/.exec(line.trim());
    if (m) facts.set(m[1]!, Number(m[2]));
  }
  const tokens = facts.get("total_tokens") ?? facts.get("subagent_tokens");
  const toolUses = facts.get("tool_uses");
  const ms = facts.get("duration_ms");
  if (tokens === undefined && toolUses === undefined && ms === undefined)
    return { usage: joinLines(usage) };
  return {
    ...(ms !== undefined && { ms }),
    ...(tokens !== undefined && { tokens }),
    ...(toolUses !== undefined && { toolUses }),
  };
}

export function noticeOf(notice: TaskNotice): Notice {
  return {
    ...(notice.at !== undefined && { at: notice.at }),
    ...(notice.status !== undefined && { status: notice.status }),
    ...(notice.summary !== undefined && { summary: notice.summary }),
    ...(notice.usage && usageOf(notice.usage)),
    ...(notice.result && { result: proseOf(notice.result) }),
  };
}
