/** An MCP tool's name, `mcp__<server>__<tool>`, split at the first `__` after the server's first character. */
export function mcpNameOf(name: string | undefined): {
  server?: string;
  tool?: string;
} {
  if (!name?.startsWith("mcp__") || /[\n\r\u2028\u2029]/.test(name)) return {};
  const at = name.indexOf("__", 6);
  return at < 0 || at + 2 >= name.length
    ? {}
    : { server: name.slice(5, at), tool: name.slice(at + 2) };
}

/** What the first `<tag>…</tag>` in `text` holds; a start that doesn't close means no later one closes either. */
export function insideTag(text: string, tag: string): string | undefined {
  const start = text.indexOf(`<${tag}>`);
  const body = start + tag.length + 2;
  const end = start < 0 ? -1 : text.indexOf(`</${tag}>`, body);
  return end < 0 ? undefined : text.slice(body, end);
}

/** `text` without its `<tag>…</tag>` blocks. */
export function withoutTag(text: string, tag: string): string {
  const [open, close] = [`<${tag}>`, `</${tag}>`];
  let out = "";
  let from = 0;
  for (;;) {
    const start = text.indexOf(open, from);
    const end = start < 0 ? -1 : text.indexOf(close, start + open.length);
    if (end < 0) return out + text.slice(from);
    out += text.slice(from, start);
    from = end + close.length;
  }
}

const NOTICE_TAGS = ["task-notification", "system-reminder"] as const;

/**
 * Each `<task-notification>` or `<system-reminder>` block in `text`, in order:
 * the first close of its own tag after a start ends it. A start whose block
 * doesn't close means no later start of that tag closes either.
 */
export function* noticeBlocks(text: string) {
  const next = new Map<string, number>();
  let from = 0;
  for (;;) {
    let start = -1;
    let tag: (typeof NOTICE_TAGS)[number] | undefined;
    for (const t of NOTICE_TAGS) {
      let at = next.get(t);
      if (at === undefined || (at >= 0 && at < from))
        next.set(t, (at = text.indexOf(`<${t}>`, from)));
      if (at >= 0 && (start < 0 || at < start)) [start, tag] = [at, t];
    }
    if (tag === undefined) return;
    const body = start + tag.length + 2;
    const end = text.indexOf(`</${tag}>`, body);
    if (end < 0) {
      next.set(tag, -1);
      continue;
    }
    from = end + tag.length + 3;
    yield { tag, start, end: from, body: text.slice(body, end) };
  }
}

/** `text` with each run of whitespace that holds a line break as ` · `. */
export const joinLines = (text: string) =>
  text.replace(/\s+/g, (space) => (space.includes("\n") ? " · " : space));
