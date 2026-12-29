import { blankQuotes } from "../tree/quotes.ts";
/** Invisible wrap hints in a command's text: word joiners, and zero-width spaces. */
const HINTS = /[\u200B\u2060]/g;
export const plain = (text: string) => text.replace(HINTS, "");

/** Control characters but a tab and a line break, and the marks that set or turn text's direction: a terminal obeys or hides them. */
const CONTROLS =
  // oxlint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
/** Text as it goes on the clipboard, which may be pasted into a terminal. */
export const forClipboard = (text: string) => text.replace(CONTROLS, "");

/**
 * The text with a word joiner between each two characters that aren't
 * spaces (`before` is the one ahead of it), so a line wraps at its spaces
 * only, never inside a path or a flag.
 */
export function glued(text: string, before = " "): string {
  let out = "";
  let previous = before;
  for (const c of text) {
    if (!/\s/.test(c) && previous !== "" && !/\s/.test(previous))
      out += "\u2060";
    out += c;
    previous = c;
  }
  return out;
}

/** A long, well-known prefix of a path in a line, drawn as `shown`, its full path its `title`. */
export interface ShortPath {
  /** Where the prefix starts in the text. */
  at: number;
  /** The prefix left out. */
  hidden: string;
  /** What stands for it. */
  shown: string;
  /** Where the path ends in the text. */
  end: number;
  /** The whole path. */
  title: string;
}

/** A Claude Code session's scratchpad, up to its `/scratchpad`. */
const SCRATCHPAD =
  /(?<![\w.~/-])(?:\/private)?\/tmp\/claude-\d+\/[^/\s'"]+\/[^/\s'"]+(?=\/scratchpad(?:\/|$|[\s'";|&)]))/g;
/** A home directory, followed by its own path or nothing. */
const HOME =
  /(?<![\w.~/-])\/(?:Users|home)\/[^/\s'"$`;|&<>()]+(?=\/|$|[\s;|&)])/g;
const PATH_END = /[\s'"`;|&<>()]/;

let last = { line: "", unquoted: "" };
/** A line with its quoted text blanked, kept for the next call: a line is asked about once for each of its tokens. */
function unquotedOf(line: string): string {
  if (last.line !== line) last = { line, unquoted: blankQuotes(line) };
  return last.unquoted;
}

/**
 * The paths in a line's text to draw short: a scratchpad's long prefix as
 * `…`, and a home directory as `~` where bash would read it so (outside
 * quotes). `column` is where the text sits in `line`.
 */
export function shortPathsIn(
  text: string,
  line: string = text,
  column = 0,
): ShortPath[] {
  const out: ShortPath[] = [];
  const add = (match: RegExpExecArray, shown: string) => {
    let end = match.index + match[0].length;
    while (end < text.length && !PATH_END.test(text[end]!)) end++;
    out.push({
      at: match.index,
      hidden: match[0],
      shown,
      end,
      title: text.slice(match.index, end),
    });
  };
  for (const match of text.matchAll(SCRATCHPAD)) add(match, "…");
  for (const match of text.matchAll(HOME)) {
    const at = column + match.index;
    if (unquotedOf(line)[at] !== line[at]) continue;
    if (out.some((p) => match.index >= p.at && match.index < p.end)) continue;
    add(match, "~");
  }
  return out.sort((a, b) => a.at - b.at);
}

/** A run of a text cut at its short paths: plain text, or a path drawn short. */
export type ShortRun =
  | { at: number; text: string }
  | { at: number; path: ShortPath; rest: string };

/**
 * A text cut at the paths shortPathsIn finds, each path with what follows its
 * hidden prefix. `whole`: the text is one path, spaces and all.
 */
export function shortRuns(
  text: string,
  line: string = text,
  column = 0,
  whole = false,
): ShortRun[] {
  const out: ShortRun[] = [];
  let i = 0;
  for (const found of shortPathsIn(text, line, column)) {
    const path =
      whole && found.at === 0
        ? { ...found, end: text.length, title: text }
        : found;
    if (path.at < i) continue;
    if (path.at > i) out.push({ at: i, text: text.slice(i, path.at) });
    out.push({
      at: path.at,
      path,
      rest: text.slice(path.at + path.hidden.length, path.end),
    });
    i = path.end;
  }
  if (i < text.length) out.push({ at: i, text: text.slice(i) });
  return out;
}
