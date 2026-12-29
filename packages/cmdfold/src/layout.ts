export interface Line {
  indent: number;
  /** Where the line's first token starts, or -1 while it has none. */
  first: number;
  /** Where its last token ends. */
  end: number;
  /** The backslash of each line continuation the line keeps. */
  continuations: number[];
  /** Heredoc bodies, which follow the line's newline verbatim. */
  bodies: string;
  /** Each heredoc's body, as offsets into `bodies`. */
  heredocs: [number, number][];
}

const WORD = /[^\s;&|()<>'"`$\\]+/y;
const DELIMITER = /[\s;&|()<>]/;
const HEREDOC_WORD = /'([^']*)'|"([^"]*)"|\\?([^\s;&|()<>]+)/y;
const OPERATOR = /^(?:&&|\|\||\|&?|;|&)$/;

interface Heredoc {
  word: string;
  tabs: boolean;
}

const at = (re: RegExp, s: string, i: number) => {
  re.lastIndex = i;
  return re.exec(s);
};

/** Past the spaces and tabs from `i`. */
function skipBlanks(s: string, i: number): number {
  while (s[i] === " " || s[i] === "\t") i++;
  return i;
}

/** Whether only blanks and a comment are left on the line. */
function restOfLineEmpty(s: string, i: number): boolean {
  const j = skipBlanks(s, i);
  return j >= s.length || s[j] === "\n" || s[j] === "#";
}

/** Whether `then` or `do` is the next word. */
function thenOrDo(s: string, i: number): boolean {
  const j = skipBlanks(s, i);
  return ["then", "do"].some(
    (word) =>
      s.startsWith(word, j) &&
      (j + word.length >= s.length || DELIMITER.test(s[j + word.length]!)),
  );
}

/**
 * Whether a subshell's `)` comes next, so a `&` before it ends the subshell's last command, not a line. A `{ }`
 * group already breaks after its `{`, and its `}` keeps a line of its own as after a `;`.
 */
function closesSubshell(s: string, i: number): boolean {
  return s[skipBlanks(s, i)] === ")";
}

/** The heredoc whose `<<` is at `i`, and where its operator and delimiter end; none when no delimiter follows. */
export function heredocAt(
  s: string,
  i: number,
): { heredoc?: Heredoc; end: number } {
  const tabs = s[i + 2] === "-";
  const start = skipBlanks(s, i + (tabs ? 3 : 2));
  const m = at(HEREDOC_WORD, s, start);
  if (!m) return { end: i + 2 };
  return {
    heredoc: { word: m[1] ?? m[2] ?? m[3]!, tabs },
    end: start + m[0].length,
  };
}

/** The lines `fold` lays a command out on, each with its heredoc bodies. */
export function linesOf(command: string): Line[] {
  const s = command;
  const lines: Line[] = [];
  let depth = 0;
  /**
   * The `&&`, `||` and `|` chains open, by depth. One indents the lines that continue it, unless it starts on the line
   * whose `(` opened its depth, which already indents them.
   */
  const chains: { depth: number; indents: boolean }[] = [];
  const level = () => depth + chains.filter((chain) => chain.indents).length;
  /** The depth a `(` on the current line opened. */
  let opened = -1;
  const newLine = (): Line => ({
    indent: level(),
    first: -1,
    end: -1,
    continuations: [],
    bodies: "",
    heredocs: [],
  });
  let line = newLine();
  let heredocs: Heredoc[] = [];
  let commandPlace = true;
  let afterChain = false;
  /** How many case statements are open, whether one waits for its `in`, and whether a pattern is being read. */
  let cases = 0;
  let awaitIn = false;
  let pattern = false;
  let inTest = false;
  let naming = false;
  /** The depths a `$(` that runs a chain opened. */
  const substitutions: number[] = [];
  /** Where the value of an assignment that starts a command begins (`k=` then `$(`). */
  let assignsAt = -1;

  const token = (from: number, to: number) => {
    if (line.first < 0) line.first = from;
    line.end = to;
  };
  const cut = () => {
    if (line.first >= 0) lines.push(line);
    line = newLine();
    opened = -1;
  };
  // No break may come between a heredoc's operator and the newline its body follows. A case statement keeps each
  // pattern and its commands on one line.
  const breakAfter = (i: number) => {
    if (heredocs.length || inTest || cases || restOfLineEmpty(s, i)) return;
    cut();
  };
  const endChains = () => {
    while (chains.length && chains.at(-1)!.depth >= depth) chains.pop();
  };
  const open = () => ++depth;
  const close = () => {
    depth = Math.max(0, depth - 1);
    while (chains.length && chains.at(-1)!.depth > depth) chains.pop();
    if (line.first < 0) line.indent = level();
  };
  const closeCase = () => {
    cases--;
    pattern = false;
    close();
  };
  /** do, then, else and elif sit at the depth of the loop or if they belong to. */
  const outdent = () => {
    if (line.first < 0) line.indent = Math.max(0, level() - 1);
  };

  let i = 0;
  while (i < s.length) {
    const c = s[i]!;
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    if (c === "\\" && s[i + 1] === "\n") {
      // Kept only where it already sits between words, so the layout's indentation can't join or split one.
      const between =
        i === 0 ||
        DELIMITER.test(s[i - 1]!) ||
        i + 2 >= s.length ||
        DELIMITER.test(s[i + 2]!);
      if (line.first >= 0 && between) line.continuations.push(i);
      i += 2;
      continue;
    }
    if (c === "#" && (i === 0 || DELIMITER.test(s[i - 1]!))) {
      const end = s.indexOf("\n", i);
      token(i, end < 0 ? s.length : end);
      i = end < 0 ? s.length : end;
      continue;
    }
    if (c === "\n") {
      let end = i + 1;
      for (const h of heredocs) {
        const from = end;
        const [body, next] = heredocEnd(s, from, h);
        line.heredocs.push([from - i, body - i]);
        end = next;
      }
      if (heredocs.length)
        line.bodies = s.slice(i, s[end - 1] === "\n" ? end - 1 : end);
      heredocs = [];
      i = end;
      commandPlace = true;
      if (inTest) continue;
      if (!afterChain) endChains();
      cut();
      continue;
    }

    const placed = commandPlace;
    const start = i;
    commandPlace = false;
    afterChain = false;
    if (c === "\\") i += 2;
    else if (c === "'") i = closing(s, i + 1, "'");
    else if (c === '"') i = skipDouble(s, i + 1);
    else if (c === "`") i = skipEscaped(s, i + 1, "`");
    else if (c === "$" && s[i + 1] === "'") i = skipEscaped(s, i + 2, "'");
    else if (
      c === "$" &&
      s[i + 1] === "(" &&
      s[i + 2] !== "(" &&
      i === assignsAt &&
      !inTest &&
      !pattern &&
      holdsChain(s, i + 2) &&
      endsCommand(s, skipGroup(s, i + 2, ")"))
    ) {
      // An assignment whose whole value is a command substitution running a chain (`k=$(a | b)`) lays the chain out as
      // a command of its own: a break after `$(`, and its `)` on a line of its own. A substitution inside another
      // command (`cd $(…) && …`) stays whole, so that command stays on one line.
      i += 2;
      open();
      substitutions.push(depth);
      commandPlace = true;
      token(start, i);
      breakAfter(i);
      continue;
    } else if (c === "$" && (s[i + 1] === "(" || s[i + 1] === "{"))
      i = skipGroup(s, i + 2, s[i + 1] === "(" ? ")" : "}");
    else if ((c === "<" || c === ">") && s[i + 1] === "(")
      i = skipGroup(s, i + 2, ")");
    else if (pattern && (c === "|" || c === "(" || c === ")")) {
      i++;
      if (c === ")") {
        pattern = false;
        commandPlace = true;
      }
    } else if (c === "<" && s[i + 1] === "<" && s[i + 2] === "<") i += 3;
    else if (c === "<" && s[i + 1] === "<") {
      const { heredoc, end } = heredocAt(s, i);
      if (heredoc) heredocs.push(heredoc);
      i = end;
    } else if (
      (c === "&" && s[i + 1] === "&") ||
      (c === "|" && s[i + 1] === "|") ||
      (c === "|" && s[i - 1] !== ">")
    ) {
      i += c === "|" && s[i + 1] === "&" ? 2 : c === s[i + 1] ? 2 : 1;
      token(start, i);
      commandPlace = true;
      if (inTest) continue;
      afterChain = true;
      if (chains.at(-1)?.depth !== depth)
        chains.push({ depth, indents: opened !== depth });
      breakAfter(i);
      continue;
    } else if (c === ";" && (s[i + 1] === ";" || s[i + 1] === "&")) {
      i += s[i + 1] === ";" && s[i + 2] === "&" ? 3 : 2;
      commandPlace = true;
      pattern = cases > 0;
    } else if (
      c === ";" ||
      (c === "&" && s[i - 1] !== ">" && s[i - 1] !== "<" && s[i + 1] !== ">")
    ) {
      i++;
      token(start, i);
      commandPlace = true;
      if (inTest) continue;
      endChains();
      // `(server &)` keeps its `)` on the line.
      if (c === "&" ? !closesSubshell(s, i) : !thenOrDo(s, i)) breakAfter(i);
      continue;
    } else if (c === "(" && s[i + 1] === "(") i = skipGroup(s, i + 1, ")");
    else if (c === "(" || c === ")") {
      if (!inTest && c === ")" && substitutions.at(-1) === depth) {
        substitutions.pop();
        close();
        breakAfter(i);
        i++;
        token(start, i);
        continue;
      }
      i++;
      if (!inTest && c === "(") opened = open();
      else if (!inTest) close();
      // `name()` defines a function, whose body comes next.
      commandPlace = c === "(" || s[start - 1] === "(";
    } else {
      const word = at(WORD, s, i)?.[0] ?? c;
      i += word.length;
      if (placed && /^[A-Za-z_]\w*=$/.test(word)) assignsAt = i;
      const whole = i >= s.length || DELIMITER.test(s[i]!);
      // An assignment before a command (`A=1 k=$(…)`, `A=1 cmd`): the next word still starts the command.
      if (
        placed &&
        whole &&
        /^[A-Za-z_]\w*=/.test(word) &&
        !inTest &&
        !pattern &&
        !awaitIn
      ) {
        token(start, i);
        commandPlace = true;
        continue;
      }
      // `function name` defines a function, whose body comes next.
      if (naming && !placed) {
        naming = false;
        commandPlace = true;
      }
      if (inTest) inTest = !(whole && word === "]]");
      else if (pattern || awaitIn) {
        if (whole && word === "esac" && pattern) closeCase();
        else if (whole && word === "in" && awaitIn) {
          awaitIn = false;
          pattern = true;
        }
      } else if (placed && whole) {
        if (word === "[[") inTest = true;
        else if (word === "function") naming = true;
        else if (word === "if" || word === "while" || word === "until") {
          open();
          commandPlace = true;
        } else if (word === "for" || word === "select") open();
        else if (word === "case") {
          open();
          cases++;
          awaitIn = true;
        } else if (
          word === "do" ||
          word === "then" ||
          word === "else" ||
          word === "{"
        ) {
          if (word === "{") open();
          else outdent();
          commandPlace = true;
          token(start, i);
          breakAfter(i);
          continue;
        } else if (word === "elif") {
          outdent();
          commandPlace = true;
        } else if (word === "esac" && cases > 0) closeCase();
        else if (word === "done" || word === "fi" || word === "}") close();
      }
    }
    token(start, i);
  }
  cut();
  return lines.some(({ indent }) => indent > MAX_INDENT)
    ? [{ ...newLine(), indent: 0, first: 0, end: s.length }]
    : lines;
}

/** A line as `fold` lays it out, without its heredoc bodies. */
export function headOf(s: string, line: Line): string {
  const indent = "  ".repeat(line.indent);
  const pieces: string[] = [];
  let from = line.first;
  for (const c of line.continuations) {
    if (c >= line.end) break;
    pieces.push(s.slice(from, c));
    from = c + 2;
  }
  pieces.push(s.slice(from, line.end));
  let text = "";
  for (const piece of pieces.map(trimBlanks).filter(Boolean)) {
    if (!text) text = piece;
    else if (OPERATOR.test(piece)) text += ` ${piece}`;
    else text += ` \\\n${indent}  ${piece}`;
  }
  return indent + text;
}

/** Without the blanks at either end, except one a backslash escapes. */
function trimBlanks(piece: string): string {
  let end = piece.length;
  while (end > 0 && (piece[end - 1] === " " || piece[end - 1] === "\t")) {
    let slashes = 0;
    while (piece[end - 2 - slashes] === "\\") slashes++;
    if (slashes % 2) break;
    end--;
  }
  return piece.slice(skipBlanks(piece, 0), end);
}

/** Past the closing `quote`, from inside the quotes; the end when there is none. */
function closing(s: string, from: number, quote: string): number {
  const end = s.indexOf(quote, from);
  return end < 0 ? s.length : end + 1;
}

/** A command with deeper lines stays as written: each line of a thousand open groups would be thousands of blanks. */
const MAX_INDENT = 40;

/** How deep substitutions and quotes in each other are read; what is deeper runs to the end, rather than overflow the stack. */
const MAX_DEPTH = 200;

function skipDouble(s: string, i: number, depth = 0): number {
  if (depth > MAX_DEPTH) return s.length;
  while (i < s.length) {
    const c = s[i]!;
    if (c === "\\") i += 2;
    else if (c === '"') return i + 1;
    else if (c === "`") i = skipEscaped(s, i + 1, "`");
    else if (c === "$" && (s[i + 1] === "(" || s[i + 1] === "{"))
      i = skipGroup(s, i + 2, s[i + 1] === "(" ? ")" : "}", depth + 1);
    else i++;
  }
  return s.length;
}

/** Past the closing `quote` of backticks or `$' '`, in which a backslash escapes it. */
export function escapedEnd(s: string, i: number, quote: string): number {
  while (i < s.length) {
    if (s[i] === "\\") i += 2;
    else if (s[i] === quote) return i + 1;
    else i++;
  }
  return -1;
}

function skipEscaped(s: string, i: number, quote: string): number {
  const end = escapedEnd(s, i, quote);
  return end < 0 ? s.length : end;
}

/** Whether the `$( )` whose inside starts at `i` holds `&&`, `||`, `|`, `;` or `&` of its own, outside quotes and nested groups. */
function holdsChain(s: string, i: number): boolean {
  while (i < s.length) {
    const c = s[i]!;
    if (c === "\\") i += 2;
    else if (c === "'") i = closing(s, i + 1, "'");
    else if (c === '"') i = skipDouble(s, i + 1);
    else if (c === "`") i = skipEscaped(s, i + 1, "`");
    else if (c === "$" && s[i + 1] === "'") i = skipEscaped(s, i + 2, "'");
    else if (c === "$" && (s[i + 1] === "(" || s[i + 1] === "{"))
      i = skipGroup(s, i + 2, s[i + 1] === "(" ? ")" : "}");
    else if (c === "(") i = skipGroup(s, i + 1, ")");
    else if (s.startsWith("<<<", i)) i += 3;
    else if (s.startsWith("<<", i)) return false;
    else if (c === "#" && DELIMITER.test(s[i - 1]!)) return false;
    else if (c === "\n" || c === ")") return false;
    else if (c === "|" || c === ";" || c === "&") {
      // Not a redirection's `>|`, `>&`, `<&` or `&>`.
      if (
        s[i - 1] === ">" ||
        s[i - 1] === "<" ||
        (c === "&" && s[i + 1] === ">")
      )
        i++;
      else return true;
    } else i++;
  }
  return false;
}

/** Whether `i` ends a word: the end, or a blank or operator next. */
/** Whether a command ends at `i`, past blanks: the end, a newline, an operator or a comment (not `k=$(…) make`). */
function endsCommand(s: string, i: number): boolean {
  const j = skipBlanks(s, i);
  return j >= s.length || /[\n;&|)#]/.test(s[j]!);
}

/** Past the `close` that ends a group (from just inside it), with what's nested in it, heredoc bodies too, passed over whole. */
function skipGroup(s: string, i: number, close: string, nested = 0): number {
  if (nested > MAX_DEPTH) return s.length;
  const open = close === ")" ? "(" : "{";
  let depth = 1;
  let heredocs: Heredoc[] = [];
  while (i < s.length) {
    const c = s[i]!;
    if (c === "\\") i += 2;
    else if (c === "'") i = closing(s, i + 1, "'");
    else if (c === '"') i = skipDouble(s, i + 1, nested + 1);
    else if (c === "`") i = skipEscaped(s, i + 1, "`");
    else if (c === "$" && s[i + 1] === "'") i = skipEscaped(s, i + 2, "'");
    else if (c === "$" && (s[i + 1] === "(" || s[i + 1] === "{"))
      i = skipGroup(s, i + 2, s[i + 1] === "(" ? ")" : "}", nested + 1);
    else if (c === "#" && close === ")" && DELIMITER.test(s[i - 1]!)) {
      const end = s.indexOf("\n", i);
      i = end < 0 ? s.length : end;
    } else if (c === "<" && s[i + 1] === "<" && s[i + 2] === "<") i += 3;
    else if (c === "<" && s[i + 1] === "<" && close === ")") {
      const { heredoc, end } = heredocAt(s, i);
      if (heredoc) heredocs.push(heredoc);
      i = end;
    } else if (c === "\n") {
      i++;
      for (const h of heredocs) i = heredocEnd(s, i, h)[1];
      heredocs = [];
    } else {
      if (c === open) depth++;
      else if (c === close && --depth === 0) return i + 1;
      i++;
    }
  }
  return s.length;
}

/** Where a heredoc's body, which starts at `i`, ends (before the newline ahead of its delimiter), and past its delimiter's line. */
function heredocEnd(
  s: string,
  i: number,
  { word, tabs }: Heredoc,
): [body: number, end: number] {
  const start = i;
  while (i < s.length) {
    const at = i;
    const end = s.indexOf("\n", i);
    const line = s.slice(i, end < 0 ? s.length : end);
    i = end < 0 ? s.length : end + 1;
    let from = 0;
    while (tabs && line[from] === "\t") from++;
    if (line.slice(from) === word) return [Math.max(start, at - 1), i];
  }
  return [s.length, s.length];
}
