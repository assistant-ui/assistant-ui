import type {
  BlockNode,
  FootnoteDefinitionNode,
  LineRange,
  RootNode,
} from "./ast";
import { closeOpenBlock } from "./complete";
import { markdownTokenizer } from "./parse";
import { syntaxOf } from "./text-node";
import type { Tokenizer } from "./tokenizer/types";

/** Experimental: any release can change it. */
export type MarkdownSessionUpdateOptions = {
  /** The message is complete, so nothing left open at its end is closed provisionally. */
  final?: boolean;
};

/** Experimental: any release can change it. */
export type MarkdownSession = {
  /** Parses the full text of a message; when the text extends the previous update, only the blocks that can still change are parsed again, and every earlier block is returned as the same object. Until `final`, emphasis, code spans, and links left open at the end of the text render as closed. */
  update(text: string, options?: MarkdownSessionUpdateOptions): RootNode;
};

type SessionState = {
  text: string;
  lineStarts: number[];
  settled: BlockNode[];
  open: BlockNode[];
  /** Reference and footnote definitions resolve across blocks, so every update reparses the whole text. */
  wholeText: boolean;
  root: RootNode;
};

const lineStartsOf = (text: string, starts: number[] = [0], from = 0) => {
  for (let index = from; index < text.length; index++) {
    if (text.charCodeAt(index) === 10) starts.push(index + 1);
  }
  return starts;
};

const shiftLines = (block: BlockNode, offset: number): BlockNode => {
  block.lines.start += offset;
  block.lines.end += offset;
  switch (block.type) {
    case "blockquote":
      block.children.forEach((child) => shiftLines(child, offset));
      break;
    case "list":
      for (const item of block.children) {
        item.lines.start += offset;
        item.lines.end += offset;
        item.children.forEach((child) => shiftLines(child, offset));
      }
      break;
    case "table":
      for (const row of block.children) {
        row.lines.start += offset;
        row.lines.end += offset;
      }
      break;
  }
  return block;
};

// Text nodes with one value can differ in which characters are literal, which decides what is closed provisionally.
const contentOf = (notes: FootnoteDefinitionNode[] | undefined) =>
  JSON.stringify(notes, (_key, value) =>
    value?.type === "text" ? [value.value, syntaxOf(value)] : value,
  );

/** Closes the block the text ends in, which can be a footnote's; one that ended before the final line has nothing left open. */
const closeEnd = (raw: RootNode, text: string): RootNode => {
  if (/\n[ \t]*\n[ \t]*$/.test(text)) return raw;
  const lineCount = raw.footnotes?.length
    ? text.trimEnd().split("\n").length
    : 0;
  let open: BlockNode | undefined;
  let owner: RootNode | FootnoteDefinitionNode = raw;
  for (const node of [raw, ...(raw.footnotes ?? [])]) {
    const last = node.children.at(-1);
    if (!last || last.lines.end < lineCount) continue;
    // A note defined inside a list or quote ends with it and starts no earlier.
    if (open && last.lines.start < open.lines.start) continue;
    open = last;
    owner = node;
  }
  if (!open) return raw;
  const closed = closeOpenBlock(open, text.slice(text.lastIndexOf("\n") + 1));
  if (closed === open) return raw;
  const children = [...owner.children.slice(0, -1), closed];
  if (owner === raw || !raw.footnotes) return { ...raw, children };
  return {
    ...raw,
    footnotes: raw.footnotes.map((note) =>
      note === owner ? { ...note, children } : note,
    ),
  };
};

export const createSession = (tokenizer: Tokenizer): MarkdownSession => {
  let state: SessionState | undefined;

  const commit = (
    text: string,
    lineStarts: number[],
    settled: BlockNode[],
    blocks: BlockNode[],
    wholeText: boolean,
    footnotes?: FootnoteDefinitionNode[],
  ): RootNode => {
    const children = [...settled, ...blocks];
    // A block starting on the unfinished final line can still become a continuation of the block before it (`*` into `**`), so that block stays open too.
    const last = children.at(-1);
    const openCount =
      last && children.length > 1 && last.lines.start >= lineStarts.length - 1
        ? 2
        : 1;
    const split = Math.max(children.length - openCount, 0);
    state = {
      text,
      lineStarts,
      settled: children.slice(0, split),
      open: children.slice(split),
      wholeText,
      root: { type: "root", children, ...(footnotes && { footnotes }) },
    };
    return state.root;
  };

  const parseWhole = (text: string): RootNode => {
    const result = tokenizer.parse(text);
    const previous = state?.root.footnotes;
    const footnotes =
      previous && contentOf(previous) === contentOf(result.footnotes)
        ? previous
        : result.footnotes;
    return commit(
      text,
      lineStartsOf(text),
      [],
      result.blocks,
      result.hasReferenceDefinitions,
      footnotes,
    );
  };

  const parse = (text: string): RootNode => {
    if (state?.text === text) return state.root;

    const openBlock = state?.open[0];
    if (
      !state ||
      !openBlock ||
      state.wholeText ||
      !text.startsWith(state.text)
    ) {
      return parseWhole(text);
    }

    const previous = state;
    const previousLineCount = previous.lineStarts.length;
    const lineStarts = lineStartsOf(
      text,
      previous.lineStarts,
      previous.text.length,
    );
    const startLine = openBlock.lines.start;
    const tail = tokenizer.parse(text.slice(lineStarts[startLine]));
    if (tail.hasReferenceDefinitions) return parseWhole(text);

    // A block parses from its own lines alone, and the text only grew, so an
    // open block that still ends at the same offset keeps its object.
    const endOf = ({ end }: LineRange, lineCount: number, length: number) =>
      end < lineCount ? lineStarts[end]! : length;
    const blocks = tail.blocks.map((block) => {
      shiftLines(block, startLine);
      const reused = previous.open.find(
        (open) =>
          open.type === block.type &&
          open.lines.start === block.lines.start &&
          open.lines.end === block.lines.end,
      );
      return reused &&
        endOf(reused.lines, previousLineCount, previous.text.length) ===
          endOf(block.lines, lineStarts.length, text.length)
        ? reused
        : block;
    });

    return commit(text, lineStarts, previous.settled, blocks, false);
  };

  let projected: { raw: RootNode; root: RootNode } | undefined;

  // The provisional closing is a projection of the raw parse, which the session
  // keeps, so a later update reparses and compares against what was written.
  const closeOpenEnd = (raw: RootNode, text: string): RootNode => {
    if (projected?.raw === raw) return projected.root;
    const root = closeEnd(raw, text);
    projected = { raw, root };
    return root;
  };

  return {
    update(input, options) {
      const text = input.includes("\r") ? input.replace(/\r\n?/g, "\n") : input;
      const raw = parse(text);
      return options?.final ? raw : closeOpenEnd(raw, text);
    },
  };
};

/** Experimental: any release can change it. */
export const createMarkdownSession = (): MarkdownSession =>
  createSession(markdownTokenizer);
