/** One `s` command of a sed script: what it finds, what it puts there, and its flags. */
export interface Substitution {
  find: string;
  replace: string;
  flags: string;
}

/**
 * A span of a line that a sed editing files in place draws apart, by columns
 * in the line: an option (`-i`, `''`, `-e`), or a script word as its
 * substitutions.
 */
export type SedSpan =
  | { kind: "option"; start: number; end: number }
  | {
      kind: "script";
      start: number;
      end: number;
      substitutions: Substitution[];
    };

/** A word of a command: where it is in the line and its value, `undefined` when an expansion or glob makes it unknown. */
interface Word {
  start: number;
  end: number;
  value: string | undefined;
}

const OPERATOR = /[;&|()<>]/;
const KEYWORD = /^(?:if|then|elif|else|do|while|until|time|!|\{|\()$/;
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
/** Options that change nothing about how a substitution reads. */
const PLAIN_OPTIONS = new Set([
  "-E",
  "-r",
  "-s",
  "-u",
  "--regexp-extended",
  "--separate",
  "--unbuffered",
  "--posix",
]);

/**
 * The word at `i` (past any spaces), or what ends the command there:
 * `"operator"` at `;`, `&`, `|`, `(`, `)`, `<` or `>`, `"end"` at the line's
 * end or a comment, `undefined` when it can't be read on this line alone
 * (an unclosed quote, a command substitution).
 */
function wordAt(
  line: string,
  i: number,
): Word | "operator" | "end" | undefined {
  while (i < line.length && /\s/.test(line[i]!)) i++;
  if (i >= line.length || line[i] === "#") return "end";
  if (OPERATOR.test(line[i]!)) return "operator";
  const start = i;
  let value: string | undefined = "";
  const add = (text: string) => {
    if (value !== undefined) value += text;
  };
  while (i < line.length) {
    const c = line[i]!;
    if (/\s/.test(c) || OPERATOR.test(c)) break;
    if (c === "'") {
      const close = line.indexOf("'", i + 1);
      if (close < 0) return undefined;
      add(line.slice(i + 1, close));
      i = close + 1;
    } else if (c === '"') {
      let j = i + 1;
      let text = "";
      for (; j < line.length && line[j] !== '"'; j++) {
        const d = line[j]!;
        if (d === "\\" && j + 1 < line.length) {
          const n = line[++j]!;
          text += /[$`"\\]/.test(n) ? n : `\\${n}`;
        } else if (d === "$" || d === "`") {
          if (line[j + 1] === "(" || d === "`") return undefined;
          value = undefined;
        } else text += d;
      }
      if (j >= line.length) return undefined;
      add(text);
      i = j + 1;
    } else if (c === "\\") {
      if (i + 1 >= line.length) return undefined;
      add(line[i + 1]!);
      i += 2;
    } else if (c === "$" || c === "`") {
      if (line[i + 1] === "(" || c === "`") return undefined;
      value = undefined;
      i++;
    } else {
      // A glob or a brace expansion (`{a,b}`, `{1..3}`) makes bash pass other words.
      if (/[*?[{]/.test(c)) value = undefined;
      add(c);
      i++;
    }
  }
  return { start, end: i, value };
}

/** The part of an `s` command up to its delimiter, an escaped delimiter unescaped; `undefined` when it doesn't end on this line. */
function partOf(
  script: string,
  from: number,
  delimiter: string,
  regex: boolean,
): { text: string; end: number } | undefined {
  let text = "";
  for (let i = from; i < script.length;) {
    const c = script[i]!;
    if (c === "\n") return undefined;
    if (c === "\\") {
      const n = script[i + 1];
      if (n === undefined || n === "\n") return undefined;
      text += n === delimiter ? n : c + n;
      i += 2;
    } else if (c === delimiter) {
      return { text, end: i + 1 };
    } else if (regex && c === "[") {
      // A bracket expression holds the delimiter as itself: `s/[/]/x/`.
      let j = i + 1;
      if (script[j] === "^") j++;
      if (script[j] === "]") j++;
      for (; j < script.length && script[j] !== "]"; j++) {
        if (script[j] === "[" && /[:.=]/.test(script[j + 1] ?? "")) {
          const close = script.indexOf(`${script[j + 1]}]`, j + 2);
          if (close < 0) return undefined;
          j = close + 1;
        }
        if (script[j] === "\n") return undefined;
      }
      if (j >= script.length) return undefined;
      text += script.slice(i, j + 1);
      i = j + 1;
    } else {
      text += c;
      i++;
    }
  }
  return undefined;
}

/**
 * A sed script as its substitutions: one or more `s` commands, apart by `;`,
 * with no address, and flags among `g`, `i`, `I` and an occurrence number.
 * `undefined` for anything else (`y`, an address, `p` or `w`, a block, more
 * than one line), so it draws as written.
 */
export function substitutionsOf(script: string): Substitution[] | undefined {
  const out: Substitution[] = [];
  let i = 0;
  for (;;) {
    while (i < script.length && /[\s;]/.test(script[i]!)) {
      if (script[i] === "\n") return undefined;
      i++;
    }
    if (i >= script.length) break;
    const delimiter = script[i + 1];
    if (script[i] !== "s" || !delimiter || /[\s\\]/.test(delimiter))
      return undefined;
    const find = partOf(script, i + 2, delimiter, true);
    if (!find || find.text === "") return undefined;
    const replace = partOf(script, find.end, delimiter, false);
    if (!replace) return undefined;
    i = replace.end;
    let flags = "";
    while (i < script.length && /[gIi0-9]/.test(script[i]!))
      flags += script[i++];
    while (i < script.length && /[ \t]/.test(script[i]!)) i++;
    if (i < script.length && script[i] !== ";") return undefined;
    out.push({ find: find.text, replace: replace.text, flags });
  }
  return out.length ? out : undefined;
}

/**
 * Each sed on a line that edits files in place (`sed -i`, `sed -i ''`,
 * `-i.bak`, `--in-place`), its scripts read as substitutions and its options
 * set apart. A sed that only prints, or one whose options or script this
 * can't read for sure, adds nothing: it draws as written.
 */
export function sedSpansIn(line: string): SedSpan[] {
  const out: SedSpan[] = [];
  let i = 0;
  while (i < line.length) {
    const words: Word[] = [];
    let atStart = true;
    for (;;) {
      const word = wordAt(line, i);
      if (word === undefined) return out;
      if (word === "end") {
        i = line.length;
        break;
      }
      if (word === "operator") {
        while (i < line.length && /\s/.test(line[i]!)) i++;
        const op = /^(?:>&|>\||&>>?|>>?|<<<|<<-?|<&|<)/.exec(line.slice(i));
        if (op) {
          // A redirection and its target: not words of the command.
          i += op[0].length;
          const target = wordAt(line, i);
          if (typeof target !== "object") {
            if (target === undefined) return out;
            break;
          }
          i = target.end;
          continue;
        }
        i++;
        if (line[i - 1] === "(" || line[i - 1] === ")") {
          if (words.length) break;
          continue;
        }
        while (i < line.length && /[;&|]/.test(line[i]!)) i++;
        break;
      }
      i = word.end;
      // `2>&1`: the fd before a redirection is no word.
      if (
        /^\d+$/.test(line.slice(word.start, word.end)) &&
        /[<>]/.test(line[i] ?? "")
      )
        continue;
      const raw = line.slice(word.start, word.end);
      // An array assignment, `a=(sed -i …)`, holds words and runs none of them.
      if (/^[A-Za-z_]\w*\+?=$/.test(raw) && line[i] === "(") return out;
      if (atStart && (KEYWORD.test(raw) || ASSIGNMENT.test(raw))) continue;
      atStart = false;
      words.push(word);
    }
    const name = words[0]?.value;
    if (name === "sed" || name === "gsed")
      out.push(...sedSpans(words.slice(1)));
  }
  return out;
}

/** A sed's spans from its arguments, or none when it doesn't edit in place or anything in it is unclear. */
function sedSpans(args: Word[]): SedSpan[] {
  const options: SedSpan[] = [];
  const scripts: Word[] = [];
  const rest: Word[] = [];
  let inPlace = false;
  let ended = false;
  for (let k = 0; k < args.length; k++) {
    const word = args[k]!;
    const value = word.value;
    const option = (): SedSpan => ({
      kind: "option",
      start: word.start,
      end: word.end,
    });
    if (
      ended ||
      value === undefined ||
      !value.startsWith("-") ||
      value === "-"
    ) {
      rest.push(word);
      continue;
    }
    if (value === "--") {
      ended = true;
      options.push(option());
    } else if (value === "-e" || value === "--expression") {
      const script = args[k + 1];
      if (!script) return [];
      options.push(option());
      scripts.push(script);
      k++;
    } else if (/^-[Ersu]*i$/.test(value)) {
      inPlace = true;
      options.push(option());
      // BSD's suffix, empty: `sed -i '' …`.
      const next = args[k + 1];
      if (next?.value === "") {
        options.push({ kind: "option", start: next.start, end: next.end });
        k++;
      }
    } else if (
      /^-i[^A-Za-z]/.test(value) ||
      value === "--in-place" ||
      value.startsWith("--in-place=")
    ) {
      inPlace = true;
      options.push(option());
    } else if (PLAIN_OPTIONS.has(value) || /^-[Ersu]+$/.test(value)) {
      options.push(option());
    } else return [];
  }
  // With no `-e`, the first word that isn't an option is the script.
  if (!scripts.length && rest.length) scripts.push(rest.shift()!);
  if (!inPlace || !rest.length || !scripts.length) return [];
  const spans: SedSpan[] = [...options];
  for (const script of scripts) {
    const substitutions =
      script.value === undefined ? undefined : substitutionsOf(script.value);
    if (!substitutions) return [];
    spans.push({
      kind: "script",
      start: script.start,
      end: script.end,
      substitutions,
    });
  }
  return spans.sort((a, b) => a.start - b.start);
}
