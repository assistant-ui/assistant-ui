import { headOf, linesOf } from "./layout.ts";
import { heredocLanguage, partsOf, type Part } from "./parts.ts";
import {
  armOf,
  roleOf,
  rolesIn,
  type PlacedCommand,
  type Role,
} from "./roles.ts";

export type { Part, Role };

/** A command of a folded command: the lines of its text it spans, and its role there. */
export interface Command {
  /** Its first line in the outline's text. */
  line: number;
  /** Its last line: past its heredoc bodies and multi-line quotes. */
  endLine: number;
  /**
   * What it does to files, in context: a `cd` that a write or a build after
   * it depends on is `"neutral"`, not `"read"`. A loop, `if`, case or group
   * it opens over several lines: the role of all that runs in it.
   */
  role: Role;
  /**
   * The lines of the loop, `if`, case or group it opens that hold no command
   * (`do`, `else`, `done`, `fi`, `esac`, a group's `)`): they take its role,
   * so the construct reads as one.
   */
  structure: number[];
  /** Its `structure` lines when it reads: they read as quiet as it does. */
  quiet: number[];
}

/** A shell command as a person should see it. */
export interface Folded {
  /** The command laid out, one command a line. Lines and offsets point into it. */
  text: string;
  /** The whole command's role: `"edit"` when any command edits, `"read"` when every one reads. */
  role: Role;
  /** Its commands, in order. */
  commands: Command[];
  /** Its plumbing, and code in another language, by offsets into `text`, in order. */
  parts: Part[];
}

/** A line that is only structure: a closing keyword or bracket. */
const NOT_A_COMMAND = /^(?:done|fi|esac|\}|\)|else|then|do)\W*$/;

/** For each row of a line, whether it goes on with the row before: inside a quote, or after a backslash. */
function continuedRows(head: string): boolean[] {
  const out = [false];
  let quote = "";
  for (let i = 0; i < head.length; i++) {
    const c = head[i]!;
    if (c === "\n") out.push(quote !== "");
    else if (c === "\\") {
      if (head[i + 1] === "\n" && quote !== "'") {
        out.push(true);
        i++;
      } else if (quote !== "'") i++;
    } else if (quote) {
      if (c === quote[quote.length - 1]) quote = "";
    } else if (c === "'" || c === '"') quote = c;
    else if (c === "$" && head[i + 1] === "'") {
      quote = "$'";
      i++;
    } else if (c === "#" && (i === 0 || /[\s;&|()]/.test(head[i - 1]!))) {
      while (i + 1 < head.length && head[i + 1] !== "\n") i++;
    }
  }
  return out;
}

/**
 * Lays out a shell command for a person to review: one command per line, broken after `&&`, `||`, `|`, `;` and
 * `&`, with what sits inside `do`, `then`, `else`, `{ }` and `( )` indented. The text is the same command: a break
 * goes only where the shell already allows a newline, so it parses to what the original does.
 *
 * With it come what each part does: each command's role (`"read"` when it only looks, `"edit"` when it writes
 * files, `"neutral"` otherwise), its plumbing (`|`, `&&`, `;`, `2>&1`, `2>/dev/null`), which only connects the
 * commands that act, and the code in other languages its programs take (`python3 -c "…"`, `sh -c '…'`, a heredoc
 * `python3 -` reads).
 */
export function fold(command: string): Folded {
  const lines: string[] = [];
  const parts: Part[] = [];
  const placed: PlacedCommand[] = [];
  let offset = 0;
  /** The indentation of each case laid over several lines that is open, its arms a level in. */
  const cases: number[] = [];
  for (const unit of linesOf(command)) {
    const head = headOf(command, unit);
    const opening = head.split("\n", 1)[0]!;
    const indent = opening.length - opening.trimStart().length;
    // A case arm's line starts with its pattern (`completed*) break;;`), which runs nothing.
    const arm = cases.length > 0 && indent === cases.at(-1)! + 2;
    if (/^esac\b/.test(opening.trimStart()) && indent === cases.at(-1))
      cases.pop();
    if (/^case\s.*\sin$/.test(opening.trim())) cases.push(indent);
    const text = head + unit.bodies;
    const line = lines.length;
    for (const part of partsOf(head))
      parts.push({
        ...part,
        start: part.start + offset,
        end: part.end + offset,
      });
    unit.heredocs.forEach(([from, to], k) => {
      const language = heredocLanguage(head, k);
      if (!language || to <= from) return;
      const at = offset + head.length;
      parts.push({ kind: "code", start: at + from, end: at + to, language });
    });
    const rows = head.split("\n");
    const last = line + text.split("\n").length - 1;
    // A row that goes on with the one before (a quote it opened, its backslash) is the same command; any other row
    // of the line, inside a `$( )` laid over several rows, starts a command of its own.
    const continues = continuedRows(head);
    let from = 0;
    rows.forEach((_, row) => {
      if (row + 1 < rows.length && continues[row + 1]) return;
      const first = rows[from]!.trim();
      if (!NOT_A_COMMAND.test(first)) {
        placed.push({
          line: line + from,
          endLine: row + 1 === rows.length ? last : line + row,
          text: first,
          // A continuation or a multi-line quote: the whole command, so what follows it counts too.
          role: roleOf(
            rows
              .slice(from, row + 1)
              .map((piece, k) =>
                (arm && from === 0 && k === 0 ? armOf(piece) : piece).replace(
                  /(?<!\\)\\$/,
                  "",
                ),
              )
              .join(" "),
          ),
        });
      }
      from = row + 1;
    });
    lines.push(...text.split("\n"));
    offset += text.length + 1;
  }
  const { roles, quiet, structure } = rolesIn(lines, placed);
  const commands = placed.map(({ line, endLine }, i): Command => ({
    line,
    endLine,
    role: roles[i]!,
    structure: [],
    quiet: [],
  }));
  for (const [line, opener] of structure)
    commands[opener]!.structure.push(line);
  for (const [line, opener] of quiet) commands[opener]!.quiet.push(line);
  return {
    text: lines.join("\n"),
    role: roles.includes("edit")
      ? "edit"
      : roles.length > 0 && roles.every((role) => role === "read")
        ? "read"
        : "neutral",
    commands,
    parts: parts.sort((a, b) => a.start - b.start),
  };
}
