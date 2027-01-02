// One message (convert/message.ts), a growing one too, as a page draws it without a parser: the transcript tree's own
// nodes, prose and code as safe hast, commands folded, code colored. For a program that sends messages on, so the result
// is never larger than it may be, and `plainMessageTree` is there for when reading a message takes too long.
import {
  bytesOf,
  head,
  startOf,
  type Message,
  type MessageCall,
  type MessagePart,
} from "../convert/message.ts";
import { toJson } from "../convert/json.ts";
import { TRAJECTORY_SCHEMA_VERSION } from "../parse.ts";
import type { SafeElement } from "../safe-hast.ts";
import type { Action, TrajectoryWithSteps } from "../types.ts";
import { argOf, kindOf } from "./action.ts";
import { callOf } from "./call.ts";
import { treeContext } from "./context.ts";
import { stepToTree } from "./convert.ts";
import { highlight } from "./highlight.ts";
import { codeOf, plainOf, proseOf, writtenOf } from "./markdown.ts";
import type {
  CallNode,
  Code,
  MessageNode,
  MessageTree,
  Part,
} from "./nodes.ts";
import { writtenShell } from "./shell.ts";

export interface MessageTreeOptions {
  /** The most its JSON may take, in UTF-8; 10,000 at least, for what every message has. What doesn't fit is cut: outputs first, then inputs and texts, then the last parts (`more`). */
  maxBytes: number;
  /** The agent's folder: paths in it are drawn short. */
  cwd?: string;
  /** As written: no Markdown, no folding, no colors. */
  plain?: boolean;
}

const sizeOf = (value: unknown) => bytesOf(JSON.stringify(value));

/** How long an output, a string of an input and a text may be: each step is tried when the one before was too large. */
const STEPS = [
  { output: 2_000, input: 16_000, text: Infinity },
  { output: 500, input: 16_000, text: Infinity },
  { output: 100, input: 16_000, text: Infinity },
  { output: 100, input: 4_000, text: Infinity },
  { output: 100, input: 500, text: Infinity },
  { output: 100, input: 100, text: 50_000 },
  { output: 100, input: 100, text: 10_000 },
  { output: 100, input: 100, text: 2_000 },
  { output: 100, input: 100, text: 200 },
] as const;

/** How long a string of a tool the tree doesn't know may be; the longer ones are for commands, files and changes. */
const UNKNOWN = 2_000;

/** Deeper than any tool's input; JSON.stringify itself overflows the stack at some thousands. */
const MAX_DEPTH = 100;

/** An input whose strings are at most `max` long, and all it holds about `left`. */
function cutInput(input: MessageCall["input"], max: number, left: number) {
  let isCut = false;
  const cutIn = (value: unknown, depth: number): unknown => {
    if (typeof value === "string") {
      const out = head(value, Math.min(max, left));
      left -= out.length;
      isCut ||= out !== value;
      return out;
    }
    left -= 4;
    if (typeof value !== "object" || value === null) return value;
    if (depth > MAX_DEPTH) {
      isCut = true;
      return "[nested too deep]";
    }
    const out: [string, unknown][] = [];
    for (const [key, one] of Object.entries(value)) {
      left -= Array.isArray(value) ? 0 : key.length;
      if (left <= 0) {
        isCut = true;
        break;
      }
      out.push([key, cutIn(one, depth + 1)]);
    }
    return Array.isArray(value)
      ? out.map(([, one]) => one)
      : Object.fromEntries(out);
  };
  return { input: cutIn(input, 0) as MessageCall["input"], isCut };
}

/** The named fields alone: one that somebody adds to a message later isn't sent on before it is named here. */
const only = <T extends object, K extends keyof T>(from: T, ...names: K[]) =>
  Object.fromEntries(
    names.flatMap((name) =>
      from[name] === undefined ? [] : [[name, from[name]]],
    ),
  ) as Pick<T, K>;

/** Names and ids at 200 characters each: longer ones are nobody's, and nothing would fit beside them. */
const named = <T extends MessageCall["input"]>(names: T) =>
  cutInput(names, 200, 1_000).input as T;

type Step = (typeof STEPS)[number];

/** A text's first part, and how large it all was. */
const cutText = (text: string, { text: max }: Step, bytes?: number) => ({
  text: head(text, max),
  ...(bytes !== undefined && { bytes }),
  ...(text.length > max && { bytes: bytes ?? bytesOf(text) }),
});

function cutPart(one: MessagePart, step: Step): MessagePart[] {
  switch (one.type) {
    case "text":
    case "reasoning":
      return [{ type: one.type, ...cutText(one.text, step, one.bytes) }];
    case "compaction": {
      const { text, ...size } = cutText(one.summary ?? "", step, one.bytes);
      return [{ type: "compaction", ...(text && { summary: text }), ...size }];
    }
    case "error": {
      const { text, ...size } = cutText(one.message, step, one.bytes);
      return [{ type: "error", message: text, ...size }];
    }
    case "media":
      return [{ type: "media", mediaType: head(one.mediaType, 200) }];
    case "call": {
      const kind = kindOf(actionOf(one));
      const isUnknown = kind === "other" || kind === "mcp";
      const { input, isCut } = cutInput(
        one.input,
        isUnknown ? Math.min(step.input, UNKNOWN) : step.input,
        2 * step.input,
      );
      return [
        {
          ...only(one, "type", "status", "inputBytes", "bytes"),
          ...named(only(one, "id", "name")),
          input,
          ...(isCut && {
            inputBytes: one.inputBytes ?? bytesOf(toJson(one.input)),
          }),
          ...(one.preview !== undefined && {
            preview: (kind === "shell" ? startOf : head)(
              one.preview,
              step.output,
            ),
          }),
          ...cutInput(only(one, "error"), step.output, 3 * step.output).input,
          ...(one.subagent && {
            subagent: named(only(one.subagent, "name", "thread")),
          }),
        },
      ];
    }
    default:
      return [];
  }
}

const actionOf = (call: MessageCall): Action => ({
  action_id: call.id,
  name: call.name,
  arguments: call.input,
  ...(call.preview !== undefined && {
    output: [{ type: "text", text: call.preview }],
  }),
  ...(call.status === "failed" && {
    errored: true,
    ...(call.error !== undefined && { error: { message: call.error } }),
  }),
  ...(call.subagent && {
    canonical: {
      type: "subagent",
      subagent: {
        ...(call.subagent.name && { agent_name: call.subagent.name }),
        ...(call.subagent.thread && { trajectory_id: call.subagent.thread }),
      },
    },
  }),
});

/** A call by its name, input and output alone, as written. */
function writtenCall(action: Action): Omit<CallNode, "status"> {
  const kind = kindOf(action);
  const command =
    kind === "shell"
      ? argOf(action, "command", "CommandLine", "cmd")
      : undefined;
  const output = action.output?.map(({ text }) => text).join("\n");
  const error = action.error?.message;
  const why =
    error ?? (action.errored && kind !== "shell" ? output : undefined);
  const said = {
    ...(output && { stdout: codeOf(output) }),
    ...(error && { stderr: codeOf(error) }),
  };
  return {
    type: "call",
    id: action.action_id,
    tool: action.name ?? "",
    kind,
    ...(why && { error: why.split("\n", 1)[0]! }),
    label: { verb: action.name ?? "Tool" },
    ...(command !== undefined && { shell: writtenShell(command) }),
    children: [
      command !== undefined
        ? { type: "result", kind: "terminal", terminals: [said] }
        : {
            type: "result",
            kind: "output",
            input: {
              json: codeOf(JSON.stringify(action.arguments, null, 2), "json"),
            },
            ...(output && { output: codeOf(output) }),
            ...(error && { error }),
          },
    ],
  };
}

/** What the model, or a person, said: a person's words aren't Markdown to them. */
function saidOf(
  { type, text }: Extract<MessagePart, { text: string }>,
  role: Message["role"],
  read: typeof proseOf,
): Part {
  const node =
    role === "assistant"
      ? { ...read(text), part: type === "text" ? "text" : "thought" }
      : { ...plainOf(text), part: "prompt" };
  const { part, data, ...root } = node;
  return { ...root, data: { ...data, part } } as Part;
}

/** The nodes of each of a message's parts. */
function nodesOf(
  { role, children }: Message,
  { cwd, plain }: MessageTreeOptions,
): MessageNode[][] {
  const actions = new Map(
    children.flatMap((one) =>
      one.type === "call" ? [[one, actionOf(one)] as const] : [],
    ),
  );
  const entry: TrajectoryWithSteps = {
    type: "trajectory",
    trajectory_id: "",
    trajectory: { ...(cwd !== undefined && { environments: [{ cwd }] }) },
    steps: [{ source: "agent", actions: [...actions.values()] }],
  };
  const context = treeContext({
    meta: {
      schema_version: TRAJECTORY_SCHEMA_VERSION,
      document_type: "trajectories",
    },
    trajectories: [entry],
  });
  const read = plain ? writtenOf : proseOf;
  context.read = read;
  return children.map((one): MessageNode[] => {
    switch (one.type) {
      case "text":
      case "reasoning": {
        // Reminders and notices in it are parts of their own.
        const parts =
          role === "system"
            ? (stepToTree(
                {
                  source: "system",
                  content: [{ type: "text", text: one.text }],
                },
                0,
                entry,
                context,
              ).children as Part[])
            : [saidOf(one, role, read)];
        const last = parts.at(-1);
        if (one.bytes !== undefined && last) last.data.bytes = one.bytes;
        // A call's id is cut the same way, so the two still match.
        for (const { data } of parts as { data: { toolUseId?: string } }[])
          if (data.toolUseId) data.toolUseId = named({ id: data.toolUseId }).id;
        return parts;
      }
      case "call": {
        const action = actions.get(one)!;
        const { children, ...call } = plain
          ? writtenCall(action)
          : callOf(action, entry, context);
        const [result] = children;
        const isCut =
          one.bytes !== undefined && one.bytes > bytesOf(one.preview ?? "");
        return [
          {
            ...call,
            status: one.status,
            ...(one.inputBytes !== undefined && { inputBytes: one.inputBytes }),
            ...(one.subagent && { subagent: one.subagent }),
            children: [{ ...result, ...(isCut && { bytes: one.bytes }) }],
          },
        ];
      }
      case "compaction":
        return [
          {
            type: "compaction",
            ...only(one, "bytes"),
            ...(one.summary !== undefined && { summary: read(one.summary) }),
          },
        ];
      default:
        return [one];
    }
  });
}

/** The code block a message that is still written ends with. */
function lastCode({ status, children }: MessageTree): Code | undefined {
  const last = children.at(-1);
  if (status !== "streaming" || last?.type !== "root") return undefined;
  const block = last.children.at(-1) as SafeElement | undefined;
  const code = block?.type === "element" ? block.children.at(-1) : undefined;
  return code?.type === "element" && code.tagName === "code"
    ? (code as Code)
    : undefined;
}

/** The tree with the most of its nodes, from the first, that fit. */
function fitted(tree: MessageTree, maxBytes: number): MessageTree {
  if (sizeOf(tree) <= maxBytes) return tree;
  const { children, more = 0, ...message } = tree;
  const total = more + children.length;
  let left = maxBytes - sizeOf({ ...message, more: total, children: [] });
  let kept = 0;
  for (const node of children) {
    left -= sizeOf(node) + 1;
    if (left < 0) break;
    kept++;
  }
  return { ...message, more: total - kept, children: children.slice(0, kept) };
}

/** A tree, and the code block its message was still writing when it had all its parts. */
type Fit = [tree: MessageTree, open: Code | undefined];

/** The message's trees that fit without their colors, the least cut one first; the last one without its last parts if need be. */
function* treesOf(
  message: Message,
  options: MessageTreeOptions,
): Generator<Fit> {
  const { maxBytes } = options;
  /** The last tree made: its message, each part as it was cut, and the room that part's nodes take. */
  let made:
    | { json: string; parts: string[]; sizes: number[]; tree: MessageTree }
    | undefined;
  for (const step of STEPS) {
    const short = cut(message, step);
    const json = JSON.stringify(short);
    const parts = short.children.map((one) => JSON.stringify(one));
    const isLast = step === STEPS.at(-1);
    // Making a tree takes long. The parts a step leaves as they were take the room they took: where that alone is too
    // much, its tree can't fit either.
    const { parts: before, sizes } = made ?? { parts: [], sizes: [] };
    const same = sizes.filter((_, i) => parts[i] === before[i]);
    if (!isLast && same.reduce((sum, size) => sum + size, 0) > maxBytes)
      continue;
    const isNew = json !== made?.json;
    if (isNew) {
      const nodes = nodesOf(short, options);
      made = {
        json,
        parts,
        sizes: nodes.map((of) => sizeOf(of) - 2),
        tree: { ...short, children: nodes.flat() },
      };
    }
    const { tree } = made!;
    const open = lastCode(tree);
    if (isLast) yield [fitted(tree, maxBytes), open];
    else if (isNew && sizeOf(tree) <= maxBytes) yield [tree, open];
  }
}

const cut = (message: Message, step: Step): Message => {
  const { from, tokens, children } = message;
  const names = only(message, "id", "harness", "model", "at");
  const who = from && only(from, "name", "channel", "event", "signed");
  return {
    ...only(message, "type", "role", "status", "more"),
    ...named(names),
    ...(who && {
      from: cutInput(who, step.text, 4 * step.text).input as typeof who,
    }),
    ...(tokens && { tokens: only(tokens, "input", "output") }),
    children: children.flatMap((one) => cutPart(one, step)),
  };
};

/** A message as written, at once: for when `messageTree` takes too long. It never throws, and is never larger than `maxBytes`. */
export function plainMessageTree(
  message: Message,
  { maxBytes }: Pick<MessageTreeOptions, "maxBytes">,
): MessageTree {
  const [first] = treesOf(message, { maxBytes, plain: true });
  return first![0];
}

/**
 * A message as the nodes a page draws it with. Reading blocks its thread and can't be stopped from inside: where words
 * can be a stranger's, run it in a worker with a time limit, and send `plainMessageTree` when that is over.
 */
export async function messageTree(
  message: Message,
  options: MessageTreeOptions,
): Promise<MessageTree> {
  if (options.plain) return plainMessageTree(message, options);
  try {
    let last: MessageTree | undefined;
    for (const [tree, open] of treesOf(message, options)) {
      await highlight(tree.children, open);
      if (sizeOf(tree) <= options.maxBytes) return tree;
      last = tree;
    }
    if (last) return fitted(last, options.maxBytes);
  } catch {
    // Whatever a stranger's words did to a parser, the message is still there.
  }
  return plainMessageTree(message, options);
}
