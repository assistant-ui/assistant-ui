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
const JSX_CLOSE = /<\/[\w$.:-]*[ \t]*>/y;
const JSX_START = /<(?:>|[A-Za-z_$][\w$.:-]*(?=[\s/><])(?!\s+extends\s|\s*=))/y;
// Even an unfinished URL keeps its double slash out of the JSX attribute scanner.
const MDX_URL =
  /<[A-Za-z][A-Za-z0-9+.-]*:\/\/(?:(?:\\[^\r\n]|[^\\<>\r\n])*>)?/y;
const ID_VALUE =
  /\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)\s*\})/y;
const WORD = /[\w$]+/y;
const KEYWORDS = new Set([
  "return",
  "yield",
  "await",
  "case",
  "typeof",
  "in",
  "else",
  "do",
  "void",
  "delete",
  "default",
  "new",
  "instanceof",
  "export",
  "let",
  "var",
]);
const HEADING = /^[ \t]*#{1,6}(?:[ \t]|$)/;
const FENCE = /^[ \t]*(`{3,}|~{3,})/;
const ESM = /^(?:import|export) /;

/**
 * Splits JSX, JS or MDX source into JSX tags and JS block comments, skipping
 * strings, template literals, regular expressions, line comments, JSX text and
 * (in MDX) code fences, inline code and import/export blocks, so text that
 * only looks like a tag or a comment is never reported.
 */
export const tokenize = (source: string, mdx = false): Token[] => {
  const tokens: Token[] = [];
  const length = source.length;
  let i = mdx && source[0] === "\uFEFF" ? 1 : 0;

  const skipQuoted = () => {
    const quote = source[i++];
    while (i < length && !isBreak(i)) {
      const char = source[i++];
      if (char === quote) break;
      if (char === "\\") i = isBreak(i) ? afterBreak(i) : i + 1;
    }
  };

  const skipRegex = () => {
    let inClass = false;
    i++;
    while (i < length && !isBreak(i)) {
      const char = source[i++];
      if (char === "\\" && !isBreak(i)) i++;
      else if (char === "[") inClass = true;
      else if (char === "]") inClass = false;
      else if (char === "/" && !inClass) break;
    }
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
        code("expression");
      } else i++;
    }
  };

  const comment = (record: boolean) => {
    const close = source.indexOf("*/", i + 2);
    const end = close === -1 ? length : close + 2;
    if (record) tokens.push({ kind: "comment", start: i, end });
    i = end;
  };

  const unclosed = new Set<number>();
  let probing = false;

  // Only comments directly inside a JSX child expression can be note markers.
  function code(mode: "script" | "esm" | "expression" | "child") {
    const braced = mode === "expression" || mode === "child";
    const opens = probing && braced ? [i - 1] : undefined;
    const jsxDepths: number[] | undefined = probing ? [] : undefined;
    // A control condition can be followed by a regex statement, unlike a call.
    const controlParens: boolean[] = [];
    let previous = ";";
    let pending: "source" | "=" | "{" | undefined;
    // A bare name after a comma completes a let or var declaration, but const still needs an initializer.
    let constBinding = false;
    while (i < length) {
      const char = source[i]!;
      const next = source[i + 1];
      const depth = controlParens.length;
      if (char === "/" && next === "/") {
        i = lineEnd(i);
        continue;
      }
      if (char === "/" && next === "*") {
        comment(mode === "child" && depth === 0);
        continue;
      }
      const needsOperand =
        previous.length === 1
          ? "([{,=:?!&|+-*/%~^<>".includes(previous)
          : KEYWORDS.has(previous) || (depth > 0 && previous === "of");
      if (isBreak(i)) {
        i = afterBreak(i);
        // A blank line only ends a complete module statement.
        if (
          mode === "esm" &&
          depth === 0 &&
          !needsOperand &&
          !pending &&
          isBreak(skipSpace(i))
        )
          return;
        continue;
      }
      if (/\s/.test(char)) {
        i++;
        continue;
      }
      const startsExpression = needsOperand || previous === ";";
      // Literals and property names finish a value, even when a property spells a keyword.
      let token = "";
      if (char === '"' || char === "'") skipQuoted();
      else if (char === "`") template();
      else if (char === "/" && startsExpression) skipRegex();
      else if (char === "<" && startsExpression && jsxAt(i)) {
        if (jsxDepths) {
          // Keep unfinished JSX attributes on this stack during lookahead.
          jsxDepths.push(depth);
          i++;
        } else element(false);
      } else if (char === ">" && jsxDepths?.at(-1) === depth) {
        jsxDepths.pop();
        i++;
        if (source[i - 2] !== "/") children(false);
      } else if (/[\w$]/.test(char)) {
        WORD.lastIndex = i;
        const word = WORD.exec(source)![0];
        if (previous !== ".") token = word;
        i = WORD.lastIndex;
      } else if ((char === "+" || char === "-") && char === next) {
        if (startsExpression) token = char;
        i += 2;
      } else {
        token = char;
        i++;
        if ("([{".includes(char)) {
          if (char === "{") opens?.push(i - 1);
          controlParens.push(
            char === "(" && /^(?:if|for|while|with)$/.test(previous),
          );
        } else if (")]}".includes(char)) {
          if (char === "}") {
            opens?.pop();
            if (depth === 0 && braced) return;
          }
          if (controlParens.pop()) token = ";";
        }
      }
      if (mode === "esm" && depth === 0) {
        if (token === "export" || token === ";") {
          pending = undefined;
          constBinding = false;
        } else if (token === "function" || token === "class") {
          pending = "{";
        } else if (token === "const" || (constBinding && token === ",")) {
          constBinding = true;
          pending = "=";
        } else if (
          (token === "[" || token === "{") &&
          (previous === "let" ||
            previous === "var" ||
            (previous === "," && !pending))
        ) {
          pending = "=";
        } else if (
          token === "import" ||
          (previous === "export" && token === "*") ||
          (previous === "}" && token === "from")
        ) {
          pending = "source";
        } else if (
          pending === "source"
            ? char === "'" || char === '"' || token === "(" || token === "."
            : token === pending
        ) {
          pending = undefined;
        }
      }
      previous = token;
    }
    // Only unmatched openers can be skipped on later lines of the same title.
    if (opens) for (const open of opens) unclosed.add(open);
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

  const openingTag = (markdown: boolean) => {
    const start = i;
    i++;
    const name = readName();
    if (!markdown && source[i] === "<") {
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
      if (markdown && char === "<") return undefined;
      if (char === ">" || (char === "/" && source[i + 1] === ">")) {
        const selfClosing = char === "/";
        i += selfClosing ? 2 : 1;
        return { name, id, start, end: i, selfClosing };
      }
      if (char === "{") {
        if (probing && unclosed.has(i)) return undefined;
        i++;
        code("expression");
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
    return undefined;
  };

  function element(markdown: boolean) {
    const tag = openingTag(markdown);
    if (!tag) return;
    tokens.push({ kind: "open", ...tag });
    // MDX stays in text mode across tags. Only JSX in JS needs to return to code.
    if (!markdown && !tag.selfClosing) children(false);
  }

  const breaks = /[\r\n]/g;
  const isBreak = (at: number) => source[at] === "\r" || source[at] === "\n";
  const afterBreak = (at: number) =>
    source[at] === "\r" && source[at + 1] === "\n" ? at + 2 : at + 1;
  const lineEnd = (at: number) => {
    breaks.lastIndex = at;
    return breaks.exec(source)?.index ?? length;
  };

  // A backtick fence's info string cannot itself contain a backtick.
  const fenceAt = (line: string) => {
    const fence = FENCE.exec(line);
    return fence &&
      !(fence[1]!.startsWith("`") && line.slice(fence[0].length).includes("`"))
      ? fence
      : null;
  };

  // A fence can open inside a blockquote or list item, behind its marker.
  const containerFenceAt = (line: string) => {
    const fence =
      /^[ \t]*(?:(?:>[ \t]*)+|(?:[-+*]|\d{1,9}[.)])[ \t]+)(`{3,}|~{3,})(.*)$/.exec(
        line,
      );
    return fence && !(fence[1]!.startsWith("`") && fence[2]!.includes("`"))
      ? fence[1]!
      : null;
  };

  const skipFence = (marker: string) => {
    let cursor = lineEnd(i);
    while (cursor < length) {
      const start = afterBreak(cursor);
      const end = lineEnd(start);
      const line = source.slice(start, end).replace(/^[ \t]*(?:>[ \t]*)+/, "");
      const fence = FENCE.exec(line);
      if (
        fence?.[1]?.startsWith(marker) &&
        /^[ \t]*$/.test(line.slice(fence[0].length))
      ) {
        i = end;
        return;
      }
      cursor = end;
    }
    i = length;
  };

  const skipSpace = (at: number) => {
    while (source[at] === " " || source[at] === "\t") at++;
    return at;
  };

  const mdxBlock = (at: number) => {
    const start = skipSpace(at);
    const expression = source[start] === "{";
    if (expression ? unclosed.has(start) : source[start] !== "<") return false;
    MDX_URL.lastIndex = start;
    if (!expression && MDX_URL.test(source)) return false;
    // Speculative JSX and expressions must not emit tags or note markers.
    const saved = i;
    const count = tokens.length;
    i = start;
    probing = true;
    let complete;
    if (expression) {
      i++;
      code("expression");
      complete = !unclosed.has(start);
    } else {
      do {
        JSX_CLOSE.lastIndex = i;
        if (JSX_CLOSE.test(source)) {
          i = JSX_CLOSE.lastIndex;
          complete = true;
        } else {
          complete = jsxAt(i) && openingTag(true) !== undefined;
        }
        i = skipSpace(i);
      } while (complete && source[i] === "<");
    }
    probing = false;
    const end = skipSpace(i);
    i = saved;
    tokens.length = count;
    return complete && (end === length || isBreak(end));
  };

  const endsParagraph = (line: string, at: number, inParagraph = true) =>
    HEADING.test(line) ||
    mdxBlock(at) ||
    /^[ \t]*(?:$|>[ \t]*$)/.test(line) ||
    (inParagraph
      ? /^[ \t]*(?:=+|-+)[ \t]*$/
      : /^[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]*$/
    ).test(line) ||
    /^[ \t]*(?:(?:\*[ \t]*){3,}|(?:_[ \t]*){3,}|(?:-[ \t]*){3,})$/.test(line);

  const containerStart = (line: string) =>
    /^[ \t]*(?:>|(?:[-+*]|1[.)])[ \t]+\S)/.test(line);

  // A code span stays in its paragraph: a blank or block line between the
  // opening and closing runs makes the opening run literal text instead.
  const spanInterrupted = (from: number, to: number) => {
    let lineStart = from;
    while (lineStart > 0 && !isBreak(lineStart - 1)) lineStart--;
    const opening = source.slice(lineStart, lineEnd(lineStart));
    const inQuote = /^[ \t]*>/.test(opening);
    const listIndent = /^[ \t]*(?=(?:[-+*]|\d{1,9}[.)])[ \t])/.exec(opening);
    let cursor = from;
    while (cursor < to) {
      if (!isBreak(cursor)) {
        cursor++;
        continue;
      }
      const next = afterBreak(cursor);
      if (next >= to) return false;
      const line = source.slice(next, lineEnd(next));
      if (
        /^[ \t]*$/.test(line) ||
        fenceAt(line) ||
        containerFenceAt(line) ||
        endsParagraph(line, next)
      )
        return true;
      if (containerStart(line)) {
        const marker = /^[ \t]*(?:>[ \t]*|(?:[-+*]|\d{1,9}[.)])[ \t]+)/.exec(
          line,
        )!;
        const rest = line.slice(marker[0].length);
        if (
          /^[ \t]*$/.test(rest) ||
          fenceAt(rest) ||
          endsParagraph(rest, next + marker[0].length)
        )
          return true;
        const quote = /^[ \t]*>/.test(line);
        if (quote ? !inQuote : !listIndent) return true;
        if (!quote && listIndent) {
          const indent = /^[ \t]*/.exec(line)![0].length;
          if (indent <= listIndent[0].length) return true;
        }
      }
      cursor = next;
    }
    return false;
  };

  const continuation = (at: number) => {
    const next = afterBreak(at);
    const line = source.slice(next, lineEnd(next));
    return endsParagraph(line, next) ||
      fenceAt(line) ||
      containerFenceAt(line) ||
      containerStart(line)
      ? -1
      : next;
  };

  const gapEnd = (at: number) => {
    const end = skipSpace(at);
    if (!isBreak(end)) return end;
    const next = continuation(end);
    return next === -1 ? -1 : skipSpace(next);
  };

  const destinationEnd = (at: number, maxDepth: number) => {
    let cursor = at;
    if (source[cursor] === "<") {
      while (++cursor < length) {
        const char = source[cursor];
        if (char === ">") return cursor + 1;
        if (char === "<" || isBreak(cursor)) return -1;
        if (char === "\\" && /[<>\\]/.test(source[cursor + 1] ?? "")) cursor++;
      }
      return -1;
    }
    let depth = 0;
    while (cursor < length) {
      const char = source[cursor]!;
      if (char.charCodeAt(0) <= 32 || char === "\x7f") break;
      if (char === "\\" && /[()\\]/.test(source[cursor + 1] ?? "")) {
        cursor++;
      } else if (char === "(") {
        if (++depth > maxDepth) return -1;
      } else if (char === ")") {
        if (!depth) break;
        depth--;
      }
      cursor++;
    }
    return depth !== 0 || cursor === at ? -1 : cursor;
  };

  // Nested title candidates share the next unescaped closing parenthesis.
  let parenTitle: { start: number; stop: number } | undefined;
  const titleEnd = (at: number) => {
    const opener = source[at];
    if (opener !== '"' && opener !== "'" && opener !== "(") return -1;
    const closer = opener === "(" ? ")" : opener;
    let cursor = at + 1;
    if (
      opener === "(" &&
      parenTitle &&
      at >= parenTitle.start &&
      at < parenTitle.stop
    ) {
      cursor = parenTitle.stop;
    }
    while (cursor < length && source[cursor] !== closer) {
      const char = source[cursor];
      if (isBreak(cursor)) {
        const next = continuation(cursor);
        if (next === -1) break;
        cursor = next;
      } else {
        cursor++;
        if (
          char === "\\" &&
          (source[cursor] === closer || source[cursor] === "\\")
        )
          cursor++;
      }
    }
    if (opener === "(") parenTitle = { start: at, stop: cursor };
    return source[cursor] === closer ? cursor + 1 : -1;
  };

  const linkEnd = (at: number) => {
    const start = gapEnd(at + 1);
    if (start === -1) return -1;
    if (source[start] === ")") return start + 1;
    // micromark limits inline destinations to 32 nested parentheses.
    const dest = destinationEnd(start, 32);
    if (dest === -1) return -1;
    const after = gapEnd(dest);
    if (source[after] === ")") return after + 1;
    if (after <= dest) return -1;
    const title = titleEnd(after);
    if (title === -1) return -1;
    const close = gapEnd(title);
    return source[close] === ")" ? close + 1 : -1;
  };

  const definitionEnd = (at: number) => {
    let cursor = skipSpace(at);
    if (source[cursor] !== "[" || source[cursor + 1] === "^") return -1;
    cursor++;
    let size = 0;
    let nonblank = false;
    while (cursor < length && source[cursor] !== "]") {
      if (source[cursor] === "[") return -1;
      if (isBreak(cursor)) {
        cursor = continuation(cursor);
        if (cursor === -1) return -1;
        continue;
      }
      if (source[cursor] !== " " && source[cursor] !== "\t") nonblank = true;
      if (source[cursor] === "\\" && /[[\]\\]/.test(source[cursor + 1] ?? "")) {
        cursor++;
        size++;
      }
      if (++size > 999) return -1;
      cursor++;
    }
    if (!nonblank || source[cursor + 1] !== ":") return -1;
    const start = gapEnd(cursor + 2);
    if (start === -1) return -1;
    const dest = destinationEnd(start, Infinity);
    if (dest === -1) return -1;
    const after = skipSpace(dest);
    const nextLine = isBreak(after);
    const titleAt = gapEnd(dest);
    if (titleAt > dest) {
      const title = titleEnd(titleAt);
      if (title !== -1) {
        const end = skipSpace(title);
        if (end === length || isBreak(end)) return end;
      }
    }
    // A failed title on a separate line leaves a complete definition above it.
    return nextLine || after === length ? after : -1;
  };

  function children(markdown: boolean) {
    const brackets: { start: number; imageStart: number | undefined }[] = [];
    let lastLinkEnd = 0;
    let headingEnd = length;
    let lineStart = markdown;
    let canDefine = true;
    // A reference definition can be followed by another definition, but not directly by ESM.
    let afterDefinition = false;
    while (i < length) {
      const char = source[i]!;
      if (markdown && lineStart) {
        const line = source.slice(i, lineEnd(i));
        const fence = fenceAt(line)?.[1] ?? containerFenceAt(line);
        if (fence) {
          brackets.length = 0;
          canDefine = true;
          afterDefinition = false;
          skipFence(fence);
          continue;
        }
        if (canDefine) {
          if (!afterDefinition && ESM.test(line)) {
            brackets.length = 0;
            headingEnd = length;
            code("esm");
            continue;
          }
          const end = definitionEnd(i);
          if (end !== -1) {
            i = end;
            lineStart = false;
            afterDefinition = true;
            continue;
          }
        }
        canDefine =
          endsParagraph(line, i, !canDefine) ||
          (canDefine && /^[ \t]*\[\^[^\]]+\]:/.test(line));
        afterDefinition = false;
        if (headingEnd < i || canDefine || containerStart(line))
          brackets.length = 0;
        headingEnd = HEADING.test(line) ? i + line.length : length;
      }
      lineStart = false;
      if (markdown && isBreak(i)) {
        i = afterBreak(i);
        lineStart = true;
      } else if (
        markdown &&
        (char === "[" || (char === "!" && source[i + 1] === "["))
      ) {
        const image = char === "!";
        brackets.push({
          start: i,
          imageStart: image ? tokens.length : undefined,
        });
        i += image ? 2 : 1;
      } else if (markdown && char === "]" && brackets.length > 0) {
        const { start, imageStart } = brackets.pop()!;
        i++;
        if (
          source[i] !== "(" ||
          (imageStart === undefined && start < lastLinkEnd)
        )
          continue;
        const end = linkEnd(i);
        if (end === -1 || end > headingEnd) continue;
        // Image labels become alt text. Only a valid image discards their tokens.
        if (imageStart !== undefined) tokens.length = imageStart;
        else lastLinkEnd = end;
        i = end;
      } else if (char === "{") {
        i++;
        code("child");
      } else if (char === "<" && source[i + 1] === "/") {
        const start = i;
        i += 2;
        const closing = readName();
        const close = source.indexOf(">", i);
        i = close === -1 ? length : close + 1;
        tokens.push({ kind: "close", name: closing, start, end: i });
        if (!markdown) return;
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
          source[i + 1] === "!" ||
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
        if (close !== -1 && spanInterrupted(i + run, close)) close = -1;
        i = close === -1 ? i + run : close + run;
      } else i++;
    }
  }

  if (mdx) children(true);
  else code("script");
  return tokens;
};
