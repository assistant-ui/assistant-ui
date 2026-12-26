export type Token =
  | {
      kind: "open";
      name: string;
      id: string | undefined;
      start: number;
      /** Offset just after the opening tag's `>`. */
      end: number;
      selfClosing: boolean;
    }
  | { kind: "close"; name: string; start: number; end: number }
  | { kind: "comment"; start: number; end: number };

const NAME = /[A-Za-z_$][\w$.:-]*/y;
const JSX_START = /<(?:>|[A-Za-z_$][\w$.:-]*(?=[\s/><])(?!\s+extends\s|\s*=))/y;
// Even an unfinished URL keeps its double slash out of the JSX attribute scanner.
const MDX_URL =
  /<[A-Za-z][A-Za-z0-9+.-]*:\/\/(?:(?:\\[^\r\n]|[^\\<>\r\n])*>)?/y;
const ID_VALUE =
  /\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)\s*\})/y;
const KEYWORDS = new Set([
  "return",
  "yield",
  "await",
  "case",
  "typeof",
  "in",
  "of",
  "else",
  "do",
  "void",
  "delete",
]);
const FENCE = /^[ \t]*(`{3,}|~{3,})/;

/**
 * Splits JSX, JS or MDX source into JSX tags and JS block comments, skipping
 * strings, template literals, regular expressions, line comments, JSX text and
 * (in MDX) code fences and inline code, so text that only looks like a tag or
 * a comment is never reported. In MDX, a link destination and title are
 * skipped for the same reason: they are not text a tag can live in.
 */
export const tokenize = (source: string, mdx = false): Token[] => {
  const tokens: Token[] = [];
  const length = source.length;
  let i = 0;
  let brackets: { image: boolean; active: boolean }[] = [];
  let linkDeadUntil = 0;

  const startsExpression = (at: number) => {
    let cursor = at - 1;
    while (cursor >= 0 && /\s/.test(source[cursor]!)) cursor--;
    if (cursor < 0) return true;
    const char = source[cursor]!;
    if (/[\w$]/.test(char)) {
      let begin = cursor;
      while (begin > 0 && /[\w$]/.test(source[begin - 1]!)) begin--;
      return KEYWORDS.has(source.slice(begin, cursor + 1));
    }
    return "([{,;=:?!&|+-*%~^<>".includes(char);
  };

  const skipQuoted = () => {
    const quote = source[i];
    i++;
    while (i < length && source[i] !== quote && source[i] !== "\n") {
      if (source[i] === "\\") i++;
      i++;
    }
    i++;
  };

  const skipRegex = () => {
    let inClass = false;
    i++;
    while (i < length && source[i] !== "\n") {
      const char = source[i];
      if (char === "\\") i++;
      else if (char === "[") inClass = true;
      else if (char === "]") inClass = false;
      else if (char === "/" && !inClass) break;
      i++;
    }
    i++;
  };

  const template = () => {
    i++;
    while (i < length) {
      const char = source[i];
      if (char === "\\") i += 2;
      else if (char === "`") {
        i++;
        return;
      } else if (char === "$" && source[i + 1] === "{") {
        i += 2;
        code(true);
      } else i++;
    }
  };

  const comment = (record: boolean) => {
    const close = source.indexOf("*/", i + 2);
    const end = close === -1 ? length : close + 2;
    if (record) tokens.push({ kind: "comment", start: i, end });
    i = end;
  };

  /**
   * JS until EOF, or until the `}` that closes an expression when `braced`.
   * Only a block comment directly inside a JSX child expression is
   * reported, so an ordinary block comment can never be taken for a marker.
   */
  function code(braced: boolean, child = false) {
    let depth = 0;
    while (i < length) {
      const char = source[i]!;
      const next = source[i + 1];
      if (char === "/" && next === "/") {
        const end = source.indexOf("\n", i);
        i = end === -1 ? length : end;
      } else if (char === "/" && next === "*") comment(child && depth === 0);
      else if (char === '"' || char === "'") skipQuoted();
      else if (char === "`") template();
      else if (char === "/" && startsExpression(i)) skipRegex();
      else if (char === "<" && startsExpression(i) && jsxAt(i)) element(false);
      else {
        if (char === "{") depth++;
        else if (char === "}") {
          if (depth === 0 && braced) {
            i++;
            return;
          }
          depth--;
        }
        i++;
      }
    }
  }

  const jsxAt = (at: number) => {
    JSX_START.lastIndex = at;
    return JSX_START.test(source);
  };

  const readName = () => {
    NAME.lastIndex = i;
    const match = NAME.exec(source);
    if (!match) return "";
    i = NAME.lastIndex;
    return match[0];
  };

  function element(markdown: boolean) {
    const start = i;
    i++;
    const name = readName();
    if (source[i] === "<") {
      for (let depth = 0; i < length; i++) {
        if (source[i] === "<") depth++;
        else if (source[i] === ">" && --depth === 0) {
          i++;
          break;
        }
      }
    }
    let id: string | undefined;
    while (i < length) {
      const char = source[i]!;
      if (char === ">" || (char === "/" && source[i + 1] === ">")) {
        const selfClosing = char === "/";
        i += selfClosing ? 2 : 1;
        tokens.push({ kind: "open", name, id, start, end: i, selfClosing });
        if (!selfClosing) children(name, markdown);
        return;
      }
      if (char === "{") {
        i++;
        code(true);
      } else if (char === "/" && source[i + 1] === "/") i = lineEnd(i);
      else if (char === "/" && source[i + 1] === "*") {
        const close = source.indexOf("*/", i + 2);
        i = close === -1 ? length : close + 2;
      } else if (char === '"' || char === "'") {
        const close = source.indexOf(char, i + 1);
        i = close === -1 ? length : close + 1;
      } else if (/[A-Za-z_$]/.test(char)) {
        const attribute = readName();
        if (attribute === "id" && id === undefined) {
          ID_VALUE.lastIndex = i;
          const found = ID_VALUE.exec(source);
          if (found) {
            id = found.slice(1).find((value) => value !== undefined);
            i = ID_VALUE.lastIndex;
          }
        }
      } else i++;
    }
  }

  /** JSX children (or MDX text when `name` is undefined) until the closing tag. */
  const lineEnd = (at: number) => {
    const end = source.indexOf("\n", at);
    return end === -1 ? length : end;
  };

  const skipFence = (marker: string) => {
    let cursor = lineEnd(i);
    while (cursor < length) {
      const end = lineEnd(cursor + 1);
      const line = source.slice(cursor + 1, end);
      const fence = FENCE.exec(line);
      if (
        fence?.[1]?.startsWith(marker) &&
        /^[ \t]*\r?$/.test(line.slice(fence[0].length))
      ) {
        i = end;
        return;
      }
      cursor = end;
    }
    i = length;
  };

  /** Offset just after an inline link's `)`, or -1 when `at` opens no link. */
  const linkEnd = (at: number) => {
    let cursor = at + 1;
    const fail = () => {
      if (cursor - at > 1024) linkDeadUntil = Math.max(linkDeadUntil, cursor);
      return -1;
    };
    const punctuation = (char: string | undefined) =>
      char !== undefined && /[!-/:-@[-`{-~]/.test(char);
    const space = (char: string) =>
      char === " " ||
      char === "\t" ||
      char === "\n" ||
      char === "\r" ||
      char === "\f";
    const blockAfter = (newline: number) => {
      const line = source.slice(newline + 1, lineEnd(newline + 1));
      return (
        /^[ \t]*\r?$/.test(line) ||
        /^ {0,3}#{1,6}(?:[ \t\r]|$)/.test(line) ||
        FENCE.test(line)
      );
    };
    const whitespace = () => {
      const start = cursor;
      while (cursor < length && space(source[cursor]!)) {
        if (source[cursor] === "\n" && blockAfter(cursor)) return -1;
        cursor++;
      }
      return cursor > start ? 1 : 0;
    };
    if (whitespace() === -1) return fail();
    if (source[cursor] === "<") {
      cursor++;
      while (
        cursor < length &&
        source[cursor] !== ">" &&
        source[cursor] !== "<" &&
        source[cursor] !== "\n"
      ) {
        if (source[cursor] === "\\" && punctuation(source[cursor + 1]))
          cursor++;
        cursor++;
      }
      if (source[cursor] !== ">") return fail();
      cursor++;
    } else {
      let depth = 0;
      while (cursor < length) {
        const char = source[cursor]!;
        if (space(char) || char.charCodeAt(0) < 32 || char === "\x7f") break;
        if (char === "\\" && punctuation(source[cursor + 1])) {
          cursor += 2;
          continue;
        }
        if (char === "(") depth++;
        else if (char === ")") {
          if (depth === 0) break;
          depth--;
        }
        cursor++;
      }
      if (depth !== 0) return fail();
    }
    const separated = whitespace();
    if (separated === -1) return fail();
    const opener = source[cursor];
    if (opener === '"' || opener === "'" || opener === "(") {
      if (!separated) return fail();
      const closer = opener === "(" ? ")" : opener;
      cursor++;
      while (cursor < length && source[cursor] !== closer) {
        const char = source[cursor]!;
        if (char === "\\" && punctuation(source[cursor + 1])) {
          cursor += 2;
          continue;
        }
        if (closer === ")" && char === "(") return fail();
        if (char === "\n" && blockAfter(cursor)) return fail();
        cursor++;
      }
      if (cursor >= length) return fail();
      cursor++;
      if (whitespace() === -1) return fail();
    }
    return source[cursor] === ")" ? cursor + 1 : fail();
  };

  function children(name: string | undefined, markdown: boolean) {
    let lineStart = true;
    while (i < length) {
      const char = source[i]!;
      if (markdown && lineStart) {
        const line = source.slice(i, lineEnd(i));
        const fence = FENCE.exec(line);
        if (fence) {
          brackets = [];
          skipFence(fence[1]!);
          continue;
        }
        if (/^ {0,3}#{1,6}(?:[ \t\r]|$)/.test(line)) brackets = [];
      }
      lineStart = char === "\n";
      if (markdown && char === "\n" && /^[ \t]*\r?\n/.test(source.slice(i + 1)))
        brackets = [];
      if (markdown && char === "[") {
        brackets.push({
          image: source[i - 1] === "!" && source[i - 2] !== "\\",
          active: true,
        });
        i++;
      } else if (markdown && char === "]" && brackets.length > 0) {
        const opener = brackets.pop()!;
        const end =
          opener.active && source[i + 1] === "(" && i + 1 >= linkDeadUntil
            ? linkEnd(i + 1)
            : -1;
        if (end !== -1 && !opener.image)
          for (const enclosing of brackets)
            if (!enclosing.image) enclosing.active = false;
        i = end === -1 ? i + 1 : end;
      } else if (char === "{") {
        i++;
        code(true, true);
      } else if (char === "<" && source[i + 1] === "/") {
        const start = i;
        i += 2;
        const closing = readName();
        const close = source.indexOf(">", i);
        i = close === -1 ? length : close + 1;
        tokens.push({ kind: "close", name: closing, start, end: i });
        if (name !== undefined) return;
      } else if (char === "<") {
        MDX_URL.lastIndex = i;
        if (markdown && MDX_URL.test(source)) i = MDX_URL.lastIndex;
        else if (jsxAt(i)) element(markdown);
        else i++;
      } else if (
        markdown &&
        char === "\\" &&
        (source[i + 1] === "\\" ||
          source[i + 1] === "`" ||
          source[i + 1] === "<" ||
          source[i + 1] === "{" ||
          source[i + 1] === "[" ||
          source[i + 1] === "]")
      ) {
        i += 2;
      } else if (markdown && char === "`") {
        let run = 1;
        while (source[i + run] === "`") run++;
        const delimiter = "`".repeat(run);
        let close = source.indexOf(delimiter, i + run);
        while (close !== -1 && source[close + run] === "`") {
          close += run;
          while (source[close] === "`") close++;
          close = source.indexOf(delimiter, close);
        }
        i = close === -1 ? i + run : close + run;
      } else i++;
    }
  }

  if (mdx) children(undefined, true);
  else code(false);
  return tokens;
};
