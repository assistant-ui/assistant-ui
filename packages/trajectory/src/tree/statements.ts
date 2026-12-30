import { fold, type Command, type Role } from "cmdfold";
import type { Piece } from "./heredoc.ts";

/**
 * A command bash ran as statementsOf reads it (transcript.tsx's
 * BakeoffCommand is one): its text, its exit code, and the streams it
 * redirected.
 */
export interface RecordedCommand {
  text: string;
  exit_code?: number | undefined;
  redirects?: readonly { fd: "stdout" | "stderr" }[] | undefined;
}

const OPERATORS = ["&&", "||", "|&", "|", ";", "&"];

/**
 * Where `text`, up to `end`, stops before a trailing operator, or a `;` with one of `words` after it, and the spaces
 * there; `end` without one. It reads from the end: a pattern that starts with spaces is tried again at each of them.
 */
function beforeOperator(
  text: string,
  end: number,
  words: readonly string[] = ["then", "do"],
): number {
  const back = (at: number) => {
    while (at > 0 && /\s/.test(text[at - 1]!)) at--;
    return at;
  };
  for (const word of words) {
    const at = text.endsWith(word, end) ? back(end - word.length) : 0;
    if (text[at - 1] === ";") return back(at - 1);
  }
  const operator = OPERATORS.find((one) => text.endsWith(one, end));
  return operator ? back(end - operator.length) : end;
}

/** `text` without the closing brackets at its end. */
function withoutParens(text: string): string {
  let end = text.length;
  while (text[end - 1] === ")") end--;
  return text.slice(0, end);
}

/**
 * A command's text as a line of the folded command holds it, to match with
 * what bash ran: no `if`/`then`/`do` around it, no `&&` or `;` after it,
 * bash's `1>&2` as `>&2`, and no spaces.
 */
function bare(text: string): string {
  let t = text.split("\n", 1)[0]!.trim();
  for (let was = ""; was !== t;) {
    was = t;
    t = t.replace(/^(?:[({!]|(?:if|elif|while|until|then|do|else)\s)\s*/, "");
    t = t.slice(0, beforeOperator(t, t.length)).trim();
  }
  return t.replace(/(^|\s)1>&/g, "$1>&").replace(/\s+/g, "");
}

export type { Role } from "cmdfold";

/** Commands' roles as one: an edit when any edits, a read when every one reads, else neutral. */
export const roleOfAll = (roles: readonly Role[]): Role =>
  roles.includes("edit")
    ? "edit"
    : roles.length > 0 && roles.every((role) => role === "read")
      ? "read"
      : "neutral";

/** A command of the folded command: where its text is, its role, and what the record says of its run. */
export interface Statement<C extends RecordedCommand = RecordedCommand> {
  line: number;
  start: number;
  endLine: number;
  end: number;
  role: Role;
  pipedTo?: string | undefined;
  /** The last time it ran (a loop's body runs more than once), or "skipped": it never did. */
  ran: C | "skipped";
}

/** A line that is only structure: a closing keyword or bracket, or the `k=$(` that opens a command substitution. */
const NOT_A_COMMAND =
  /^(?:(?:done|fi|esac|\}|\)|else|then|do)\W*|(?:[A-Za-z_]\w*=\S*\s+)*(?:[A-Za-z_]\w*=)?\$\()$/;

/** Where a line's command ends: before a trailing `&&`, `||`, `|`, `;` or `&`. */
const endOf = (line: string) => beforeOperator(line, line.trimEnd().length, []);

/**
 * Which lines go on with a command an earlier line started: inside a quote it
 * opened (`node -e '` and its script), or after its trailing backslash.
 * Heredoc lines (`commandLine` false) are read past.
 */
function quotedLines(lines: string[], commandLine: boolean[]): boolean[] {
  let quote = "";
  /** The line before ended in a backslash outside quotes: this one goes on with its command. */
  let continued = false;
  return lines.map((line, i) => {
    const inside = quote !== "" || continued;
    continued = false;
    if (!inside && !commandLine[i]) return false;
    for (let j = 0; j < line.length; j++) {
      const c = line[j]!;
      if (quote === "'") {
        if (c === "'") quote = "";
      } else if (quote === "$'") {
        // ANSI-C quoting: a backslash escapes the next character, `\'` included.
        if (c === "\\") j++;
        else if (c === "'") quote = "";
      } else if (quote === '"') {
        if (c === "\\") j++;
        else if (c === '"') quote = "";
      } else if (c === "\\") {
        // Only a backslash that ends the line continues it (`my\\ ` escapes a space).
        if (j === line.length - 1) continued = true;
        j++;
      } else if (c === "$" && line[j + 1] === "'") {
        quote = "$'";
        j++;
      } else if (c === "'" || c === '"') quote = c;
      else if (c === "#" && (j === 0 || /[\s;&|()]/.test(line[j - 1]!))) break;
    }
    return inside;
  });
}

/**
 * The commands of the folded command, one a line as cmdfold lays them out:
 * its text without its indentation, an `if`/`do` around it, or the `&&` or
 * `;` after it; a heredoc's command reaches to its closing word, and one
 * with a quoted multi-line argument to the line that closes it. Recorded
 * commands match lines in order, from the top again when a loop goes round;
 * a command line no record matches never ran. Each takes its role from the
 * folded command's command on its line (`commands`), or `"edit"` when its record
 * shows it redirected stdout to a file.
 */
export function statementsOf<C extends RecordedCommand>(
  lines: string[],
  pieces: Piece[],
  recorded: C[],
  commands: readonly Command[] = fold(lines.join("\n")).commands,
): Statement<C>[] {
  const roles = new Map(
    commands.map((command) => [command.line, command.role]),
  );
  const keys = lines.map(bare);
  const commandLine = lines.map((line) => !NOT_A_COMMAND.test(line.trim()));
  const closes = new Map<number, number>();
  for (const [i, piece] of pieces.entries()) {
    const count = piece.text.split("\n").length;
    if (piece.body || piece.closes) {
      for (let j = piece.from; j < piece.from + count; j++)
        commandLine[j] = false;
    }
    if (piece.opens) {
      // The command reaches to the last closing word of the heredocs its line opens.
      let last = -1;
      for (const next of pieces.slice(i + 1)) {
        if (!next.body && !next.closes) break;
        if (next.closes) last = next.from;
      }
      closes.set(piece.from + count - 1, last);
    }
  }
  // A line that starts inside a quote an earlier line opened (`node -e '` and its script) continues that command.
  const quoted = quotedLines(lines, commandLine);
  quoted.forEach((inside, i) => {
    if (inside) commandLine[i] = false;
  });
  const ran = new Map<number, C>();
  const paren = new Set<number>();
  let at = 0;
  for (const command of recorded) {
    const key = bare(command.text);
    const match = (i: number) => {
      if (!commandLine[i]) return false;
      if (keys[i] === key) return true;
      if (withoutParens(keys[i]!) !== key) return false;
      paren.add(i);
      return true;
    };
    let i = keys.findIndex((_, j) => j >= at && match(j));
    if (i < 0) i = keys.findIndex((_, j) => match(j));
    if (i < 0) continue;
    ran.set(i, command);
    at = i + 1;
  }
  const out: Statement<C>[] = [];
  lines.forEach((line, i) => {
    if (!commandLine[i] || !line.trim()) return;
    let start = line.length - line.trimStart().length;
    let end = line.trimEnd().length;
    for (let was = -1; was !== start + end * 1e4;) {
      was = start + end * 1e4;
      const head = /^(?:[({!]|(?:if|elif|while|until|then|do|else)\s)\s*/.exec(
        line.slice(start, end),
      );
      if (head) start += head[0].length;
      end = Math.max(start, beforeOperator(line, end));
      if (paren.has(i) && line[end - 1] === ")" && ran.has(i)) end--;
    }
    const close = closes.get(i);
    let last = close !== undefined && close >= 0 ? close : i;
    while (quoted[last + 1]) last++;
    const hit = ran.get(i) ?? "skipped";
    const pipes =
      /(?:^|[^|])\|&?$/.test(lines[i]!.trimEnd()) ||
      (last !== i && /(?:^|[^|])\|&?$/.test(lines[last]!.trimEnd()));
    out.push({
      line: i,
      start,
      endLine: last,
      end: last === i ? end : endOf(lines[last]!),
      role:
        hit !== "skipped" && hit.redirects?.some((r) => r.fd === "stdout")
          ? "edit"
          : (roles.get(i) ?? "neutral"),
      ...(pipes && { pipedTo: "" }),
      ran: hit,
    });
  });
  for (let i = 0; i < out.length; i++) {
    if (out[i]!.pipedTo === "") {
      const next = out[i + 1];
      out[i]!.pipedTo = next
        ? lines[next.line]!.slice(
            next.start,
            next.endLine === next.line ? next.end : undefined,
          ).trim()
        : undefined;
    }
  }
  return out;
}

export const statementState = (statement: Statement) =>
  statement.ran === "skipped"
    ? "skipped"
    : statement.ran.exit_code === undefined
      ? "unknown"
      : statement.ran.exit_code === 0
        ? "done"
        : "failed";
